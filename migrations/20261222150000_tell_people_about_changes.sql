-- When an Opportunity closes, is hidden or changes a date, the people who applied find out (#104).
-- Every change happens here in one transaction; the server then emails whoever change_notices lists.

alter table public.applications
  -- Only when the organization or moderation cancelled it: both stay null if the volunteer did.
  add column cancelled_at timestamptz,
  add column cancelled_by text check (cancelled_by in ('organization', 'moderation')),
  -- The last move to another date, and the date it came from.
  add column moved_at timestamptz,
  add column previous_starts_at timestamptz,
  add column previous_ends_at timestamptz;

-- A date with applications cannot be deleted: cancelling it hides it and keeps their history.
alter table public.opportunity_sessions add column cancelled_at timestamptz;
alter policy "sessions_select_visible" on public.opportunity_sessions
  using (cancelled_at is null and opportunity_id in (select id from public.opportunities));

-- Also forgets the earlier change when someone applies again.
create function public.open_application() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (select from public.opportunity_sessions
             where id = new.session_id and cancelled_at is not null) then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and old.status = 'cancelled' then
    new.cancelled_at := null;
    new.cancelled_by := null;
    new.moved_at := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.open_application() from public, anon, authenticated;
create trigger applications_open
  before insert or update of status on public.applications
  for each row when (new.status in ('pending', 'approved'))
  execute function public.open_application();

-- A trigger, so closing, unpublishing and moderation all go through it.
create function public.cancel_future_applications() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Same lock as apply_to_session: waits for an application in progress, and the next one sees it closed.
  perform 1 from public.opportunity_sessions
    where opportunity_id = new.id and starts_at > now() order by id for update;
  update public.applications a
    set status = 'cancelled', cancelled_at = now(),
      cancelled_by = case when new.hidden_at is null then 'organization' else 'moderation' end
    from public.opportunity_sessions s
    where s.id = a.session_id and s.opportunity_id = new.id and s.starts_at > now()
      and a.status in ('pending', 'approved');
  return null;
end;
$$;
revoke execute on function public.cancel_future_applications() from public, anon, authenticated;
create trigger opportunities_cancel_future_applications after update of status on public.opportunities
  for each row when (new.status <> 'published') execute function public.cancel_future_applications();

-- Cancels a future date. p_move takes its people to the date starting at p_to; false cancels their
-- applications; null is only accepted when nobody is waiting for it.
create function public.replace_session(p_id uuid, p_to timestamptz, p_move boolean default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_old public.opportunity_sessions;
  v_new uuid;
begin
  select s.* into v_old from public.opportunity_sessions s
    join public.opportunities o on o.id = s.opportunity_id
    join public.org_members m on m.org_id = o.org_id and m.user_id = (select auth.uid())
    where s.id = p_id and s.starts_at > now() and s.cancelled_at is null
    for update of s;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_move is null and exists (select from public.applications
      where session_id = p_id and status in ('pending', 'approved')) then
    raise exception 'choice_needed' using errcode = 'P0001';
  end if;

  if p_move then
    select s.id into v_new from public.opportunity_sessions s
      where s.opportunity_id = v_old.opportunity_id and s.id <> p_id and s.starts_at = p_to
        and s.starts_at > now() and s.cancelled_at is null
      order by s.id limit 1 for update;
    if not found then
      raise exception 'no_target' using errcode = 'P0001';
    end if;
    -- The new date can already have an application of the same person. A cancelled one gives way,
    -- and so does a pending one to an approval; any other stays, and the old date is cancelled.
    delete from public.applications x using public.applications a
      where x.session_id = v_new and a.session_id = p_id and x.volunteer_id = a.volunteer_id
        and ((x.status = 'cancelled' and a.status in ('pending', 'approved'))
          or (x.status = 'pending' and a.status = 'approved'));
    update public.applications a
      set session_id = v_new, moved_at = now(),
        previous_starts_at = v_old.starts_at, previous_ends_at = v_old.ends_at
      where a.session_id = p_id and a.status in ('pending', 'approved')
        and not exists (select from public.applications x
          where x.session_id = v_new and x.volunteer_id = a.volunteer_id);
    -- Nobody approved loses their spot.
    update public.opportunity_sessions
      set spots_total = greatest(spots_total, (select count(*) from public.applications
        where session_id = v_new and status = 'approved'))
      where id = v_new;
  end if;

  update public.applications
    set status = 'cancelled', cancelled_at = now(), cancelled_by = 'organization'
    where session_id = p_id and status in ('pending', 'approved');
  update public.opportunity_sessions set cancelled_at = now() where id = p_id;
end;
$$;
revoke execute on function public.replace_session(uuid, timestamptz, boolean) from public, anon;
grant execute on function public.replace_session(uuid, timestamptz, boolean) to authenticated;

create or replace function public.decide_application(p_id uuid, p_decision public.application_status)
returns public.application_status
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_session_id uuid;
  v_app public.applications;
  v_org_id uuid;
  v_spots int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected' using errcode = '22023';
  end if;
  select a.session_id into v_session_id from public.applications a where a.id = p_id;
  -- Same lock order as apply_to_session: session first, then the application.
  select o.org_id, s.spots_total into v_org_id, v_spots
    from public.opportunity_sessions s join public.opportunities o on o.id = s.opportunity_id
    where s.id = v_session_id for update of s;
  if not found or not exists (
    select 1 from public.org_members m where m.org_id = v_org_id and m.user_id = v_uid) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select a.* into v_app from public.applications a where a.id = p_id for update;
  -- It can have moved to another date while this waited for the lock: those spots were not checked.
  if v_app.session_id <> v_session_id or v_app.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if p_decision = 'approved' and (select count(*) from public.applications a
      where a.session_id = v_session_id and a.status = 'approved') >= v_spots then
    raise exception 'no_spots' using errcode = 'P0001';
  end if;
  update public.applications a set status = p_decision, decided_at = now() where a.id = p_id;
  return p_decision;
end;
$$;

-- Saves the dates of the edit form all at once, so a failure never leaves the old and the new date.
-- Invoker: the policies on opportunity_sessions decide what the caller can write.
create function public.save_opportunity_sessions(
  p_opportunity_id uuid, p_insert jsonb, p_update jsonb, p_remove uuid[], p_replace jsonb,
  p_move boolean default null
) returns void
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
    select p_opportunity_id, x.starts_at, x.ends_at, x.spots
    from jsonb_to_recordset(p_insert) as x(starts_at timestamptz, ends_at timestamptz, spots int);
  update public.opportunity_sessions s
    set spots_total = x.spots, ends_at = coalesce(x.ends_at, s.ends_at)
    from jsonb_to_recordset(p_update) as x(id uuid, spots int, ends_at timestamptz)
    where s.id = x.id and s.opportunity_id = p_opportunity_id;
  perform public.replace_session(x.id, x."to", p_move)
    from jsonb_to_recordset(p_replace) as x(id uuid, "to" timestamptz);
  delete from public.opportunity_sessions
    where id = any(p_remove) and opportunity_id = p_opportunity_id;
end;
$$;
revoke execute on function public.save_opportunity_sessions(uuid, jsonb, jsonb, uuid[], jsonb, boolean) from public, anon;
grant execute on function public.save_opportunity_sessions(uuid, jsonb, jsonb, uuid[], jsonb, boolean) to authenticated;

-- One row per changed application to a future date that nobody was told about yet. The server sends
-- one email per person and cycle, logged under any of their applications.
create function public.change_notices(p_opportunity_id uuid)
returns table (
  kind text, application_id uuid, cycle timestamptz, email text, locale text, volunteer_name text,
  opportunity_title text, org_name text, cancelled_by text, starts_at timestamptz,
  ends_at timestamptz, previous_starts_at timestamptz, previous_ends_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  with changed as (
    select a.*,
      case when a.status = 'cancelled' then 'cancelled' else 'moved' end as change,
      case when a.status = 'cancelled' then a.cancelled_at else a.moved_at end as changed_at
    from public.applications a
    where a.status <> 'rejected'
  )
  select c.change, c.id, c.changed_at, u.email::text, coalesce(p.locale, 'es'),
    coalesce(p.display_name, u.name)::text, o.title, g.name, c.cancelled_by, s.starts_at,
    s.ends_at, c.previous_starts_at, c.previous_ends_at
  from changed c
  join public.opportunity_sessions s on s.id = c.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" u on u.id = c.volunteer_id
  left join public.profiles p on p.user_id = c.volunteer_id
  where o.id = p_opportunity_id and s.starts_at > now() and c.changed_at is not null
    and not exists (
      select from public.email_log l join public.applications x on x.id = l.application_id
      where x.volunteer_id = c.volunteer_id and l.kind = c.change and l.cycle = c.changed_at)
  order by u.email, s.starts_at;
$$;
revoke execute on function public.change_notices(uuid) from public, anon, authenticated;
grant execute on function public.change_notices(uuid) to service_role;

alter table public.email_log drop constraint email_log_kind_check,
  add constraint email_log_kind_check
    check (kind in ('received', 'approved', 'rejected', 'reminder', 'cancelled', 'moved'));

-- Only for what is still published, by name, and once more after a move to another date.
drop function public.due_reminders();
create function public.due_reminders()
returns table (
  application_id uuid, cycle timestamptz, email text, locale text, volunteer_name text,
  opportunity_title text, org_name text, starts_at timestamptz, opportunity_id uuid
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, greatest(a.applied_at, a.moved_at), vu.email::text, coalesce(vp.locale, 'es'),
    coalesce(vp.display_name, vu.name)::text, o.title, g.name, s.starts_at, o.id
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" vu on vu.id = a.volunteer_id
  left join public.profiles vp on vp.user_id = a.volunteer_id
  where a.status = 'approved' and o.status = 'published' and o.hidden_at is null
    and s.starts_at > now() and s.starts_at <= now() + interval '24 hours'
    and not exists (
      select 1 from public.email_log l
      where l.kind = 'reminder' and l.application_id = a.id
        and l.cycle = greatest(a.applied_at, a.moved_at));
$$;
revoke execute on function public.due_reminders() from public, anon, authenticated;
grant execute on function public.due_reminders() to service_role;

-- Adds who cancelled it and whether its page can still be opened.
drop function public.my_applications();
create function public.my_applications()
returns table (
  id uuid, status public.application_status, applied_at timestamptz, starts_at timestamptz,
  ends_at timestamptz, opportunity_id uuid, opportunity_title text, org_name text, hours numeric,
  cancelled_by text, is_public boolean
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return query
    select a.id, a.status, a.applied_at, s.starts_at, s.ends_at, o.id, o.title, g.name, a.hours,
      a.cancelled_by,
      o.status = 'published' and o.hidden_at is null and g.status = 'verified'
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public.organizations g on g.id = o.org_id
    where a.volunteer_id = (select auth.uid())
    order by s.starts_at;
end;
$$;
revoke execute on function public.my_applications() from public, anon;
grant execute on function public.my_applications() to authenticated;

-- Same as before, without cancelled dates: it runs as its owner, past the policy above.
create or replace function public.digest_opportunities_for_user(
  p_favorite_causes public.cause[] default null,
  p_home_lat double precision default null,
  p_home_lng double precision default null,
  p_radius_km double precision default 25,
  p_days int default 14,
  p_limit int default 5
)
returns table (
  id uuid,
  title text,
  cause public.cause,
  org_name text,
  is_remote boolean,
  city text,
  distance_km double precision,
  next_session_at timestamptz,
  source_url text
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with params as (
    select
      case
        when p_home_lat is not null and p_home_lng is not null
        then ll_to_earth(p_home_lat, p_home_lng)
      end as center,
      greatest(coalesce(p_radius_km, 25), 0) * 1000 as radius_m,
      greatest(coalesce(p_days, 14), 1) as days
  ),
  upcoming as (
    select s.opportunity_id, min(s.starts_at) as next_session_at
    from public.opportunity_sessions s
    cross join params p
    where s.starts_at > now()
      and s.cancelled_at is null
      and s.starts_at <= now() + make_interval(days => p.days)
    group by s.opportunity_id
  )
  select
    o.id,
    o.title,
    o.cause,
    g.name as org_name,
    o.is_remote,
    o.city,
    case
      when not o.is_remote and p.center is not null and o.lat is not null and o.lng is not null
      then earth_distance(p.center, ll_to_earth(o.lat, o.lng)) / 1000
    end as distance_km,
    u.next_session_at,
    o.source_url
  from public.opportunities o
  join upcoming u on u.opportunity_id = o.id
  join public.organizations g on g.id = o.org_id
  cross join params p
  where o.status = 'published'
    and o.is_sample = false
    and o.hidden_at is null
    and g.status = 'verified'
    and g.is_sample = false
    and (o.source_url is null or g.owner_user_id is not null
      or public.recently_reviewed(o.reviewed_on))
    and (
      p_favorite_causes is null
      or cardinality(p_favorite_causes) = 0
      or o.cause = any(p_favorite_causes)
    )
    and case
      when o.is_remote then true
      else
        p.center is not null
        and o.lat is not null
        and o.lng is not null
        and earth_box(p.center, p.radius_m) @> ll_to_earth(o.lat, o.lng)
        and earth_distance(p.center, ll_to_earth(o.lat, o.lng)) <= p.radius_m
    end
  order by u.next_session_at asc, distance_km asc nulls last, o.id asc
  limit greatest(1, least(coalesce(p_limit, 5), 20));
$$;

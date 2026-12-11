-- Applications to sessions. Clients only read; every write goes through the functions below,
-- which lock the session row so approved applications never exceed spots_total.
create type public.application_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table public.applications (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.opportunity_sessions(id) on delete restrict,
  volunteer_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  status       public.application_status not null,
  message      text check (char_length(message) <= 1000),
  created_at   timestamptz not null default now(),
  applied_at   timestamptz not null default now(),
  decided_at   timestamptz,
  unique (session_id, volunteer_id)
);

create index applications_session_idx on public.applications (session_id);
create index applications_volunteer_idx on public.applications (volunteer_id);

alter table public.applications enable row level security;

create policy "applications_select_own" on public.applications for select
  to authenticated using (volunteer_id = (select auth.uid()));
create policy "applications_select_member" on public.applications for select
  to authenticated using (
    session_id in (
      select s.id from public.opportunity_sessions s
      join public.opportunities o on o.id = s.opportunity_id
      where o.org_id in (select org_id from public.org_members where user_id = (select auth.uid())))
  );

grant select on public.applications to authenticated;

-- Volunteers signed up for a date and a number of spots: those cannot change under them.
create function public.guard_session_with_applications() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if (new.starts_at is distinct from old.starts_at
      or new.ends_at is distinct from old.ends_at
      or new.opportunity_id is distinct from old.opportunity_id)
     and exists (select 1 from public.applications where session_id = old.id) then
    raise exception 'session_has_applications' using errcode = 'P0001';
  end if;
  if new.spots_total < (select count(*) from public.applications
                        where session_id = old.id and status = 'approved') then
    raise exception 'spots_below_approved' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_session_with_applications() from public, anon, authenticated;

create trigger opportunity_sessions_guard_applications before update on public.opportunity_sessions
  for each row execute function public.guard_session_with_applications();

create function public.apply_to_session(p_session_id uuid, p_message text default null)
returns table (application_id uuid, status public.application_status, notify_email text, notify_locale text)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare
  v_uid text := (select auth.uid());
  v_session public.opportunity_sessions;
  v_opp public.opportunities;
  v_existing public.applications;
  v_status public.application_status;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- The lock serializes applications to one session; the count below runs after it.
  select s.* into v_session from public.opportunity_sessions s where s.id = p_session_id for update;
  if not found or v_session.starts_at <= now() then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  select o.* into v_opp from public.opportunities o where o.id = v_session.opportunity_id;
  if v_opp.status <> 'published' or v_opp.is_sample
     or not exists (select 1 from public.organizations g where g.id = v_opp.org_id and g.status = 'verified') then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles p where p.user_id = v_uid and p.adult_confirmed_at is not null) then
    raise exception 'adult_required' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.org_members m where m.org_id = v_opp.org_id and m.user_id = v_uid) then
    raise exception 'own_organization' using errcode = 'P0001';
  end if;
  select a.* into v_existing from public.applications a
    where a.session_id = p_session_id and a.volunteer_id = v_uid;
  if found and v_existing.status <> 'cancelled' then
    raise exception 'already_applied' using errcode = 'P0001';
  end if;

  v_status := case
    when v_opp.auto_approve and (select count(*) from public.applications a
      where a.session_id = p_session_id and a.status = 'approved') < v_session.spots_total
    then 'approved' else 'pending' end;

  if v_existing.id is not null then
    update public.applications a
      set status = v_status, message = p_message, applied_at = now(), decided_at = null
      where a.id = v_existing.id;
    v_id := v_existing.id;
  else
    insert into public.applications (session_id, volunteer_id, status, message)
      values (p_session_id, v_uid, v_status, p_message)
      returning id into v_id;
  end if;

  return query
    select v_id, v_status, u.email::text, coalesce(p.locale, 'es')
    from public.organizations g
    join auth."user" u on u.id = g.owner_user_id
    left join public.profiles p on p.user_id = g.owner_user_id
    where g.id = v_opp.org_id;
end;
$$;
revoke execute on function public.apply_to_session(uuid, text) from public, anon;
grant execute on function public.apply_to_session(uuid, text) to authenticated;

create function public.decide_application(p_id uuid, p_decision public.application_status)
returns table (status public.application_status, notify_email text, notify_locale text)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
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
  if v_app.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if p_decision = 'approved' and (select count(*) from public.applications a
      where a.session_id = v_session_id and a.status = 'approved') >= v_spots then
    raise exception 'no_spots' using errcode = 'P0001';
  end if;
  update public.applications a set status = p_decision, decided_at = now() where a.id = p_id;

  return query
    select p_decision, u.email::text, coalesce(p.locale, 'es')
    from auth."user" u left join public.profiles p on p.user_id = u.id
    where u.id = v_app.volunteer_id;
end;
$$;
revoke execute on function public.decide_application(uuid, public.application_status) from public, anon;
grant execute on function public.decide_application(uuid, public.application_status) to authenticated;

create function public.cancel_application(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  update public.applications set status = 'cancelled'
    where id = p_id and volunteer_id = (select auth.uid()) and status in ('pending', 'approved');
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.cancel_application(uuid) from public, anon;
grant execute on function public.cancel_application(uuid) to authenticated;

-- The volunteer's email reaches the organization only once approved.
create function public.org_applications(p_org_id uuid)
returns table (
  id uuid, status public.application_status, message text, applied_at timestamptz,
  session_id uuid, starts_at timestamptz, opportunity_id uuid, opportunity_title text,
  volunteer_name text, volunteer_email text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.org_members m
                 where m.org_id = p_org_id and m.user_id = (select auth.uid())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select a.id, a.status, a.message, a.applied_at, s.id, s.starts_at, o.id, o.title,
      coalesce(p.display_name, u.name)::text,
      case when a.status = 'approved' then u.email::text end
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join auth."user" u on u.id = a.volunteer_id
    left join public.profiles p on p.user_id = a.volunteer_id
    where o.org_id = p_org_id
    order by a.applied_at desc;
end;
$$;
revoke execute on function public.org_applications(uuid) from public, anon;
grant execute on function public.org_applications(uuid) to authenticated;

-- Definer because anon cannot read applications; it returns counts only.
create function public.session_spots(p_session_ids uuid[])
returns table (session_id uuid, approved bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, count(a.id)
  from unnest(p_session_ids) as s(id)
  left join public.applications a on a.session_id = s.id and a.status = 'approved'
  group by s.id;
$$;
revoke execute on function public.session_spots(uuid[]) from public;
grant execute on function public.session_spots(uuid[]) to anon, authenticated;

-- Definer so a volunteer still sees applications to opportunities that were closed later.
create function public.my_applications()
returns table (
  id uuid, status public.application_status, applied_at timestamptz, starts_at timestamptz,
  ends_at timestamptz, opportunity_id uuid, opportunity_title text, org_name text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return query
    select a.id, a.status, a.applied_at, s.starts_at, s.ends_at, o.id, o.title, g.name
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

-- Review fix: decisions apply only to organizations still waiting for review.
create or replace function public.admin_decide_organization(
  p_org_id uuid, p_decision public.org_status, p_reason text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_decision not in ('verified', 'rejected') then
    raise exception 'decision must be verified or rejected' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'a rejection needs a reason' using errcode = '22023';
  end if;
  update public.organizations set
    status = p_decision,
    verified_at = case when p_decision = 'verified' then now() end,
    rejection_reason = case when p_decision = 'rejected' then trim(p_reason) end
  where id = p_org_id and status = 'pending';
  if not found then
    raise exception 'organization not found or not pending' using errcode = 'P0002';
  end if;
end;
$$;

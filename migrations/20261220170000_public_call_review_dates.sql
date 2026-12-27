-- When each Public Call was last reviewed, and when its source last changed if it says so (#72).
-- The call of an Unclaimed Organization stops showing after 30 days without a review. Policies and
-- queries check the date themselves, so no job is needed.
alter table public.opportunities
  add column reviewed_on date,
  add column source_modified_on date;

-- Dates of the documented consultations: docs/research/fuentes-datos.md and convocatorias-colombia.md.
update public.opportunities set reviewed_on = case
    when id in ('6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001', '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002')
      then date '2026-12-10'
    else date '2026-12-20' end
  where source_url is not null and not is_sample;

create function public.recently_reviewed(p_reviewed_on date) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce(p_reviewed_on >= (now() at time zone 'America/Bogota')::date - 30, false)
$$;
-- The policy below runs it as whoever is reading.
grant execute on function public.recently_reviewed(date) to anon, authenticated;

drop policy "opportunities_select_public" on public.opportunities;
create policy "opportunities_select_public" on public.opportunities for select
  to anon, authenticated using (
    status = 'published'
    and hidden_at is null
    and org_id in (select id from public.organizations where status = 'verified')
    and (
      source_url is null
      or is_sample
      or public.recently_reviewed(reviewed_on)
      or org_id in (select id from public.organizations where owner_user_id is not null)
    )
  );

-- These two run as their owner, without the policy above.
create or replace function public.impact_summary()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with public_orgs as (
    select g.id, g.owner_user_id
    from public.organizations g
    where g.status = 'verified'
      and g.is_sample = false
  ),
  valid_opps as (
    select
      o.id,
      o.cause,
      o.is_remote,
      case when o.is_remote then null else nullif(btrim(o.city), '') end as city
    from public.opportunities o
    join public_orgs g on g.id = o.org_id
    where o.status = 'published'
      and o.is_sample = false
      and o.hidden_at is null
      and (o.source_url is null or g.owner_user_id is not null
        or public.recently_reviewed(o.reviewed_on))
  ),
  confirmed_apps as (
    select
      a.volunteer_id,
      a.hours,
      o.cause,
      o.is_remote,
      case when o.is_remote then null else nullif(btrim(o.city), '') end as city
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public_orgs g on g.id = o.org_id
    where a.status = 'approved'
      and a.hours_confirmed_at is not null
      and a.hours > 0
      and o.is_sample = false
      and o.hidden_at is null
      and o.status <> 'draft'
  ),
  cause_opps as (
    select cause, count(*)::int as published_opportunities
    from valid_opps
    group by cause
  ),
  cause_hours as (
    select cause, coalesce(sum(hours), 0) as confirmed_hours
    from confirmed_apps
    group by cause
  ),
  by_cause as (
    select
      coalesce(co.cause, ch.cause) as cause,
      coalesce(co.published_opportunities, 0) as published_opportunities,
      coalesce(ch.confirmed_hours, 0) as confirmed_hours
    from cause_opps co
    full join cause_hours ch on ch.cause = co.cause
    where coalesce(co.published_opportunities, 0) > 0
       or coalesce(ch.confirmed_hours, 0) > 0
  ),
  city_opps as (
    select is_remote, city, count(*)::int as published_opportunities
    from valid_opps
    where is_remote or city is not null
    group by is_remote, city
  ),
  city_hours as (
    select is_remote, city, coalesce(sum(hours), 0) as confirmed_hours
    from confirmed_apps
    where is_remote or city is not null
    group by is_remote, city
  ),
  by_city as (
    select
      coalesce(co.city, ch.city) as city,
      coalesce(co.is_remote, ch.is_remote) as is_remote,
      coalesce(co.published_opportunities, 0) as published_opportunities,
      coalesce(ch.confirmed_hours, 0) as confirmed_hours
    from city_opps co
    full join city_hours ch
      on ch.is_remote = co.is_remote
     and ch.city is not distinct from co.city
    where coalesce(co.published_opportunities, 0) > 0
       or coalesce(ch.confirmed_hours, 0) > 0
  )
  select jsonb_build_object(
    'confirmed_hours', coalesce((select sum(hours) from confirmed_apps), 0),
    'active_volunteers', coalesce((select count(distinct volunteer_id)::int from confirmed_apps), 0),
    'verified_organizations', coalesce((
      select count(*)::int from public_orgs where owner_user_id is not null
    ), 0),
    'published_opportunities', coalesce((select count(*)::int from valid_opps), 0),
    'by_cause', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'cause', cause,
          'published_opportunities', published_opportunities,
          'confirmed_hours', confirmed_hours
        )
        order by confirmed_hours desc, published_opportunities desc, cause asc
      )
      from by_cause
    ), '[]'::jsonb),
    'by_city', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'city', city,
          'is_remote', is_remote,
          'published_opportunities', published_opportunities,
          'confirmed_hours', confirmed_hours
        )
        order by is_remote asc, confirmed_hours desc, published_opportunities desc, city asc nulls last
      )
      from by_city
    ), '[]'::jsonb)
  );
$$;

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

create function public.admin_public_calls()
returns table (
  id uuid, title text, org_name text, source_url text, reviewed_on date, source_modified_on date,
  visible boolean
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select o.id, o.title, g.name, o.source_url, o.reviewed_on, o.source_modified_on,
      g.owner_user_id is not null or public.recently_reviewed(o.reviewed_on)
    from public.opportunities o
    join public.organizations g on g.id = o.org_id
    where o.source_url is not null and not o.is_sample and o.status = 'published'
      and g.status = 'verified'
    order by o.reviewed_on nulls first, g.name, o.title;
end;
$$;

-- Closing uses the status, not hidden_at: that one is for moderation.
create function public.admin_review_public_call(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('reviewed', 'closed') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  update public.opportunities set
      reviewed_on = case when p_action = 'reviewed'
        then (now() at time zone 'America/Bogota')::date else reviewed_on end,
      status = case when p_action = 'closed' then 'closed' else status end
    where id = p_id and source_url is not null and not is_sample and status = 'published';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.admin_public_calls() from public, anon;
revoke execute on function public.admin_review_public_call(uuid, text) from public, anon;
grant execute on function public.admin_public_calls() to authenticated;
grant execute on function public.admin_review_public_call(uuid, text) to authenticated;

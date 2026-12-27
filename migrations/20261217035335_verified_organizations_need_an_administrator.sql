-- Public aggregate summary for the Impact Dashboard (/impacto).
-- Returns only aggregate totals and breakdowns — never user IDs, emails, or individual rows.
-- Excludes Sample Opportunities, sample organizations, hidden Opportunities, and unverified orgs.
-- Includes Public Calls (is_sample = false, source_url is not null) in published_opportunities.
-- Only organizations with an administrator count as verified; the Public Calls of Unclaimed
-- Organizations (real, without an owner) still count as published.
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

revoke execute on function public.impact_summary() from public;
grant execute on function public.impact_summary() to anon, authenticated;

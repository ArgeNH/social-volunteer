-- Weekly Digest idempotency log and selection helpers (issue #56).
-- digest_log records one row per (user_id, week_key) so re-running the job in the same
-- America/Bogota ISO week never sends duplicates. Only service_role can read or write it.
create table public.digest_log (
  user_id text not null references auth."user"(id) on delete cascade,
  week_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, week_key)
);

alter table public.digest_log enable row level security;

revoke all on public.digest_log from public, anon, authenticated;
grant select, insert, delete on public.digest_log to service_role;

-- Returns opted-in volunteers who have not yet received the Weekly Digest for p_week_key.
create function public.due_digest_subscribers(p_week_key text)
returns table (
  user_id text,
  email text,
  display_name text,
  locale text,
  favorite_causes public.cause[],
  home_lat double precision,
  home_lng double precision
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.user_id,
    u.email::text,
    coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(u.name::text), '')) as display_name,
    coalesce(p.locale, 'es') as locale,
    coalesce(p.favorite_causes, '{}'::public.cause[]) as favorite_causes,
    p.home_lat,
    p.home_lng
  from public.profiles p
  join auth."user" u on u.id = p.user_id
  where p.digest_opt_in = true
    and u.email is not null
    and not exists (
      select 1
      from public.digest_log d
      where d.user_id = p.user_id
        and d.week_key = p_week_key
    )
  order by p.user_id;
$$;

revoke execute on function public.due_digest_subscribers(text) from public, anon, authenticated;
grant execute on function public.due_digest_subscribers(text) to service_role;

-- Selects upcoming published non-sample Opportunities (including Public Calls) for one subscriber.
-- With home coordinates: in-person within p_radius_km (default 25 km via earthdistance) plus remote.
-- Without home coordinates: remote only.
create function public.digest_opportunities_for_user(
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

revoke execute on function public.digest_opportunities_for_user(
  public.cause[],
  double precision,
  double precision,
  double precision,
  int,
  int
) from public, anon, authenticated;
grant execute on function public.digest_opportunities_for_user(
  public.cause[],
  double precision,
  double precision,
  double precision,
  int,
  int
) to service_role;

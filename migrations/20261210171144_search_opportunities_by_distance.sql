-- Search by distance, place, cause and dates. Both functions are security invoker, so the
-- caller's RLS still decides what is visible; the explicit published/verified checks keep an
-- org member's own drafts out of public search results.

-- Link to the official source of a real public call (written only by the seed: no grants).
alter table public.opportunities
  add column source_url text check (source_url is null or source_url ~ '^https://');

create index opportunities_earth_idx on public.opportunities
  using gist (extensions.ll_to_earth(lat, lng)) where not is_remote;

create function public.search_opportunities(
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_km double precision default 10,
  p_cause public.cause default null,
  p_country text default null,
  p_region text default null,
  p_city text default null,
  p_mode text default 'any',
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit int default 100
)
returns table (
  id uuid,
  title text,
  cause public.cause,
  org_name text,
  is_remote boolean,
  city text,
  lat double precision,
  lng double precision,
  distance_km double precision,
  next_session_at timestamptz,
  is_sample boolean,
  source_url text
)
language sql stable security invoker
set search_path = public, extensions
as $$
  with params as (
    select
      case when p_mode in ('onsite', 'remote') then p_mode else 'any' end as mode,
      case when p_lat is not null and p_lng is not null then ll_to_earth(p_lat, p_lng) end as center,
      greatest(coalesce(p_radius_km, 10), 0) * 1000 as radius_m
  ),
  next_session as (
    select s.opportunity_id, min(s.starts_at) as next_session_at
    from public.opportunity_sessions s
    where s.starts_at >= coalesce(p_from, now())
      and (p_to is null or s.starts_at <= p_to)
    group by s.opportunity_id
  )
  select
    o.id, o.title, o.cause, g.name, o.is_remote, o.city, o.lat, o.lng,
    case when not o.is_remote and p.center is not null
      then earth_distance(p.center, ll_to_earth(o.lat, o.lng)) / 1000 end,
    n.next_session_at, o.is_sample, o.source_url
  from public.opportunities o
  join next_session n on n.opportunity_id = o.id
  join public.organizations g on g.id = o.org_id
  cross join params p
  where o.status = 'published'
    and g.status = 'verified'
    and (p_cause is null or o.cause = p_cause)
    and (p_country is null or unaccent(lower(o.country)) = unaccent(lower(p_country)))
    and (p_region is null or unaccent(lower(o.region)) = unaccent(lower(p_region)))
    and (p_city is null or unaccent(lower(o.city)) = unaccent(lower(p_city)))
    and case
      when o.is_remote then p.mode <> 'onsite'
      else p.mode <> 'remote' and (
        p.center is null
        or (earth_box(p.center, p.radius_m) @> ll_to_earth(o.lat, o.lng)
            and earth_distance(p.center, ll_to_earth(o.lat, o.lng)) <= p.radius_m))
    end
  order by 9 nulls last, n.next_session_at
  limit greatest(1, least(coalesce(p_limit, 100), 200))
$$;

-- Places that have something to search for, for the place picker.
create function public.opportunity_places()
returns table (country text, region text, city text, total bigint)
language sql stable security invoker
set search_path = public, extensions
as $$
  select o.country, o.region, o.city, count(*)
  from public.opportunities o
  join public.organizations g on g.id = o.org_id
  where o.status = 'published'
    and g.status = 'verified'
    and o.city is not null
    and exists (
      select 1 from public.opportunity_sessions s
      where s.opportunity_id = o.id and s.starts_at >= now())
  group by o.country, o.region, o.city
  order by count(*) desc, o.city
$$;

revoke execute on function public.search_opportunities from public;
revoke execute on function public.opportunity_places from public;
grant execute on function public.search_opportunities to anon, authenticated;
grant execute on function public.opportunity_places to anon, authenticated;

-- Search gains keywords (p_q) matched against title and description. The signature changes,
-- so the old function is dropped: create or replace would leave an ambiguous overload.
drop function public.search_opportunities(
  double precision, double precision, double precision, public.cause, text, text, text, text,
  timestamptz, timestamptz, int);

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
  p_limit int default 100,
  p_q text default null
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
  -- Words of 3+ letters, accents and case ignored; input past 300 characters is cut.
  words as (
    select w from regexp_split_to_table(unaccent(lower(left(coalesce(p_q, ''), 300))), '[^[:alnum:]]+') w
    where length(w) >= 3
  ),
  next_session as (
    select s.opportunity_id, min(s.starts_at) as next_session_at
    from public.opportunity_sessions s
    where s.starts_at >= greatest(coalesce(p_from, now()), now())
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
    -- Any word close enough to a word of the title or description (one typo still matches).
    -- shortcut: no trigram index (unaccent is not immutable), scans every candidate row; add an
    -- immutable wrapper + GIN index if searches get slow.
    and (not exists (select from words) or exists (
      select from words
      where word_similarity(words.w, unaccent(lower(o.title || ' ' || coalesce(o.description, '')))) >= 0.5))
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

revoke execute on function public.search_opportunities from public;
grant execute on function public.search_opportunities to anon, authenticated;

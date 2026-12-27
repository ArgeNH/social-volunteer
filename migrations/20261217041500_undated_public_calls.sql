-- Public Calls whose source gives no date, address, minimum age or cost (#70). Nothing is made up
-- to fill the gap: a missing fact stays null.
alter table public.opportunities
  add column cost text,
  alter column min_age drop not null,
  alter column min_age drop default,
  drop constraint opportunities_check,
  add constraint opportunities_onsite_needs_coordinates check (
    is_remote
    or (lat is not null and lng is not null)
    or (source_url is not null and lat is null and lng is null));

-- The two calls already published: one had an assumed age, the other charges without saying how much.
update public.opportunities set min_age = null where id = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001';
update public.opportunities
  set cost = 'La inscripción y el curso tienen costo; se pagan a la Cruz Roja.'
  where id = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002';

-- Search gains p_sort. The signature changes, so the old function is dropped: create or replace
-- would leave an ambiguous overload.
drop function public.search_opportunities(
  double precision, double precision, double precision, public.cause, text, text, text, text,
  timestamptz, timestamptz, int, text);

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
  p_q text default null,
  p_sort text default 'distance'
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
  -- Words of 3+ letters, accents and case ignored; input past 300 characters is cut. Common
  -- Spanish and English words are skipped: "con" or "este" alone would match almost anything.
  words as (
    select w from regexp_split_to_table(unaccent(lower(left(coalesce(p_q, ''), 300))), '[^[:alnum:]]+') w
    where length(w) >= 3 and w not in (
      'algo', 'algun', 'alguna', 'como', 'con', 'cual', 'del', 'desde', 'donde', 'entre', 'esa',
      'ese', 'eso', 'esta', 'este', 'esto', 'estos', 'estas', 'hacer', 'hay', 'las', 'los', 'mas',
      'mis', 'muy', 'para', 'pero', 'por', 'puedo', 'que', 'quiero', 'sin', 'sobre', 'sus',
      'tambien', 'una', 'uno', 'unos', 'unas', 'about', 'and', 'any', 'are', 'can', 'for',
      'from', 'have', 'like', 'near', 'some', 'something', 'that', 'the', 'this', 'want', 'with')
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
    d.km, n.next_session_at, o.is_sample, o.source_url
  from public.opportunities o
  left join next_session n on n.opportunity_id = o.id
  join public.organizations g on g.id = o.org_id
  cross join params p
  cross join lateral (
    select
      -- "Varias ciudades": onsite, and the source names no place at all.
      not o.is_remote and o.lat is null and nullif(btrim(o.city), '') is null as several_cities,
      case when not o.is_remote and o.lat is not null and p.center is not null
        then earth_distance(p.center, ll_to_earth(o.lat, o.lng)) / 1000 end as km
  ) d
  where o.status = 'published'
    and g.status = 'verified'
    -- Undated: a Public Call that never had a session. Any date filter leaves it out.
    and (n.next_session_at is not null or (
      o.source_url is not null and p_from is null and p_to is null
      and not exists (select from public.opportunity_sessions s where s.opportunity_id = o.id)))
    and (p_cause is null or o.cause = p_cause)
    and (d.several_cities or (
      (p_country is null or unaccent(lower(o.country)) = unaccent(lower(p_country)))
      and (p_region is null or unaccent(lower(o.region)) = unaccent(lower(p_region)))
      and (p_city is null or unaccent(lower(o.city)) = unaccent(lower(p_city)))))
    -- Any word close enough to a word of the title or description (one typo still matches).
    -- shortcut: no trigram index (unaccent is not immutable), scans every candidate row; add an
    -- immutable wrapper + GIN index if searches get slow.
    and (not exists (select from words) or exists (
      select from words
      where word_similarity(words.w, unaccent(lower(o.title || ' ' || coalesce(o.description, '')))) >= 0.5))
    and case
      when o.is_remote then p.mode <> 'onsite'
      when p.mode = 'remote' then false
      when p.center is null or d.several_cities then true
      -- Without coordinates a radius says nothing: it needs its own city to be the one asked for.
      when o.lat is null then p_city is not null
      else earth_box(p.center, p.radius_m) @> ll_to_earth(o.lat, o.lng)
        and earth_distance(p.center, ll_to_earth(o.lat, o.lng)) <= p.radius_m
    end
  -- Groups first (real, dated, local), then the chosen order inside each one.
  order by o.is_sample, n.next_session_at is null, d.several_cities,
    case when p_sort = 'date' then n.next_session_at end,
    d.km nulls last, n.next_session_at, o.id
  limit greatest(1, least(coalesce(p_limit, 100), 200))
$$;

revoke execute on function public.search_opportunities from public;
grant execute on function public.search_opportunities to anon, authenticated;

create or replace function public.opportunity_places()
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
    and (
      exists (
        select 1 from public.opportunity_sessions s
        where s.opportunity_id = o.id and s.starts_at >= now())
      or (o.source_url is not null and not exists (
        select 1 from public.opportunity_sessions s where s.opportunity_id = o.id)))
  group by o.country, o.region, o.city
  order by count(*) desc, o.city
$$;

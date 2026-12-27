-- Review fixes for S4 (#33). Signatures are unchanged, so create or replace keeps the grants
-- and leaves no second overload.

-- Reviews of an organization that is not verified are neither shown nor accepted.
create or replace function public.save_review(p_org_id uuid, p_rating smallint, p_comment text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public.organizations g on g.id = o.org_id and g.status = 'verified'
    where a.volunteer_id = v_uid and o.org_id = p_org_id and a.hours > 0) then
    raise exception 'not_eligible' using errcode = '42501';
  end if;
  insert into public.reviews (organization_id, volunteer_id, rating, comment)
  values (p_org_id, v_uid, p_rating, nullif(btrim(p_comment), ''))
  on conflict (volunteer_id, organization_id) do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now();
end;
$$;

create or replace function public.organization_reviews(p_org_id uuid)
returns table (id uuid, rating smallint, comment text, author_name text, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id, r.rating, r.comment,
    case when cardinality(w) > 1 then w[1] || ' ' || upper(left(w[cardinality(w)], 1)) || '.'
         else w[1] end,
    r.updated_at
  from public.reviews r
  join public.organizations g on g.id = r.organization_id and g.status = 'verified'
  join auth."user" u on u.id = r.volunteer_id
  left join public.profiles p on p.user_id = r.volunteer_id
  cross join lateral regexp_split_to_array(btrim(coalesce(nullif(btrim(p.display_name), ''), u.name)), '\s+') w
  where r.organization_id = p_org_id and r.hidden_at is null
  order by r.updated_at desc;
$$;

-- Only verified organizations are offered for review, matching save_review.
create or replace function public.my_review_options()
returns table (organization_id uuid, organization_name text, rating smallint, comment text, hidden boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select g.id, g.name, r.rating, r.comment, r.hidden_at is not null
  from public.organizations g
  left join public.reviews r on r.organization_id = g.id and r.volunteer_id = (select auth.uid())
  where g.status = 'verified' and exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    where a.volunteer_id = (select auth.uid()) and o.org_id = g.id and a.hours > 0)
  order by g.name;
$$;

-- The certificate names the account's full name; the display name only when there is none.
create or replace function public.issue_certificate(p_opportunity_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_total numeric;
  v_dates timestamptz[];
  v_code text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- Serializes concurrent requests of the same volunteer and Opportunity.
  perform pg_advisory_xact_lock(hashtext(v_uid || p_opportunity_id::text));

  select sum(a.hours), array_agg(s.starts_at order by s.starts_at) into v_total, v_dates
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    where a.volunteer_id = v_uid and s.opportunity_id = p_opportunity_id
      and a.status = 'approved' and a.hours > 0;
  if v_total is null then
    raise exception 'no_hours' using errcode = 'P0001';
  end if;

  select c.code into v_code from public.certificates c
    where c.volunteer_id = v_uid and c.opportunity_id = p_opportunity_id
      and c.total_hours = v_total
      and c.issued_at = (select max(issued_at) from public.certificates
                         where volunteer_id = v_uid and opportunity_id = p_opportunity_id);
  if v_code is not null then
    return v_code;
  end if;

  insert into public.certificates
    (code, volunteer_id, opportunity_id, volunteer_name, opportunity_title, org_name, session_dates, total_hours)
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), v_uid, o.id,
         coalesce(nullif(btrim(u.name), ''), nullif(btrim(p.display_name), '')), o.title, g.name, v_dates, v_total
    from public.opportunities o
    join public.organizations g on g.id = o.org_id
    join auth."user" u on u.id = v_uid
    left join public.profiles p on p.user_id = v_uid
    where o.id = p_opportunity_id
  returning code into v_code;
  return v_code;
end;
$$;

create or replace function public.search_opportunities(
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


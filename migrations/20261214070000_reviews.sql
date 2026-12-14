-- Reviews: one per volunteer and organization, from volunteers with Confirmed Hours above zero.
-- Clients write only through save_review; the public reads through organization_reviews.
create table public.reviews (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  volunteer_id    text not null references auth."user"(id) on delete cascade,
  rating          smallint not null check (rating between 1 and 5),
  comment         text check (char_length(comment) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  hidden_at       timestamptz,
  unique (volunteer_id, organization_id)
);

create index reviews_organization_idx on public.reviews (organization_id);

alter table public.reviews enable row level security;

-- The author sees their own review, hidden or not.
create policy "reviews_select_own" on public.reviews for select
  to authenticated using (volunteer_id = (select auth.uid()));
grant select on public.reviews to authenticated;

-- Eligibility is checked only here, on write: lowering hours later never removes a review.
create function public.save_review(p_org_id uuid, p_rating smallint, p_comment text)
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
    where a.volunteer_id = v_uid and o.org_id = p_org_id and a.hours > 0) then
    raise exception 'not_eligible' using errcode = '42501';
  end if;
  insert into public.reviews (organization_id, volunteer_id, rating, comment)
  values (p_org_id, v_uid, p_rating, nullif(btrim(p_comment), ''))
  on conflict (volunteer_id, organization_id) do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now();
end;
$$;
revoke execute on function public.save_review(uuid, smallint, text) from public, anon;
grant execute on function public.save_review(uuid, smallint, text) to authenticated;

-- Public list without hidden reviews; the author shows as "Ana M." (first name, last-name initial).
create function public.organization_reviews(p_org_id uuid)
returns table (id uuid, rating smallint, comment text, author_name text, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id, r.rating, r.comment,
    case when cardinality(w) > 1 then w[1] || ' ' || upper(left(w[cardinality(w)], 1)) || '.'
         else w[1] end,
    r.updated_at
  from public.reviews r
  join auth."user" u on u.id = r.volunteer_id
  left join public.profiles p on p.user_id = r.volunteer_id
  cross join lateral regexp_split_to_array(btrim(coalesce(nullif(btrim(p.display_name), ''), u.name)), '\s+') w
  where r.organization_id = p_org_id and r.hidden_at is null
  order by r.updated_at desc;
$$;
revoke execute on function public.organization_reviews(uuid) from public;
grant execute on function public.organization_reviews(uuid) to anon, authenticated;

-- Organizations the signed-in volunteer may review, with their current review if any.
create function public.my_review_options()
returns table (organization_id uuid, organization_name text, rating smallint, comment text)
language sql stable security definer set search_path = public, pg_temp as $$
  select g.id, g.name, r.rating, r.comment
  from public.organizations g
  left join public.reviews r on r.organization_id = g.id and r.volunteer_id = (select auth.uid())
  where exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    where a.volunteer_id = (select auth.uid()) and o.org_id = g.id and a.hours > 0)
  order by g.name;
$$;
revoke execute on function public.my_review_options() from public, anon;
grant execute on function public.my_review_options() to authenticated;

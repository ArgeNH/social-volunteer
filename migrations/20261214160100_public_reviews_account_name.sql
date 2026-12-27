-- Public reviews are signed with first name + last-name initial from the account name
-- (auth."user".name), never from public.profiles.display_name. Signature is unchanged, so
-- create or replace keeps the existing anon/authenticated grants and leaves no overload.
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
  cross join lateral regexp_split_to_array(btrim(coalesce(u.name, '')), '\s+') w
  where r.organization_id = p_org_id and r.hidden_at is null
  order by r.updated_at desc;
$$;

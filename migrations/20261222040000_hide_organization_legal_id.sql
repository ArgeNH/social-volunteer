-- The NIT is for the organization's administrator and the reviewing team, not for the public API.
-- Column by column, so a new column stays private until a later migration grants it.
revoke select on public.organizations from anon, authenticated;
grant select (id, owner_user_id, name, website, socials, description, city, region, country, status,
    rejection_reason, verified_at, is_sample, created_at)
  on public.organizations to anon, authenticated;

-- The caller's own organization, NIT included: a user administers at most one.
create function public.my_organization() returns setof public.organizations
language sql stable security definer set search_path = public, pg_temp as $$
  select o.* from public.organizations o
  join public.org_members m on m.org_id = o.id
  where m.user_id = (select auth.uid()) and m.role = 'owner';
$$;
revoke execute on function public.my_organization() from public, anon;
grant execute on function public.my_organization() to authenticated;

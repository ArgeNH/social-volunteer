-- The admin reviews an organization knowing who registered it, and whether it may be repeated (#137).

-- Keeps every column the previous version of the panel reads: it runs until the new code is live.
-- decided_at is null until the first decision, so on a pending one it means it was sent again.
drop function public.pending_organizations();
create function public.pending_organizations()
returns table (
  id uuid, name text, legal_id text, website text, socials jsonb, description text,
  city text, region text, created_at timestamptz, decided_at timestamptz,
  account_name text, account_email text, account_created_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select g.id, g.name, g.legal_id, g.website, g.socials, g.description, g.city, g.region,
      g.created_at, g.decided_at, u.name::text, u.email::text, u."createdAt"::timestamptz
    from public.organizations g
    left join auth."user" u on u.id = g.owner_user_id
    where g.status = 'pending'
    order by g.created_at;
end;
$$;
revoke execute on function public.pending_organizations() from public, anon;
grant execute on function public.pending_organizations() to authenticated;

-- What tells two organizations apart. The samples are made up, so they repeat nobody.
create function public.admin_known_organizations()
returns table (
  id uuid, name text, legal_id text, website text, status public.org_status, has_owner boolean
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select g.id, g.name, g.legal_id, g.website, g.status, g.owner_user_id is not null
    from public.organizations g
    where not g.is_sample
    order by g.name;
end;
$$;
revoke execute on function public.admin_known_organizations() from public, anon;
grant execute on function public.admin_known_organizations() to authenticated;

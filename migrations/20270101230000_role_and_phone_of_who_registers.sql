-- Whoever registers an organization gives their role and a phone, for the admin to call and confirm
-- it (#138). Nullable: the earlier ones have neither. Private like the NIT: no grant to read them.
alter table public.organizations
  add column contact_role text check (char_length(btrim(contact_role)) between 2 and 80),
  add column contact_phone text check (contact_phone ~ '^[+0-9 ().-]{7,25}$'
    and char_length(regexp_replace(contact_phone, '\D', '', 'g')) between 7 and 15);
grant insert (contact_role, contact_phone) on public.organizations to authenticated;

-- The new arguments are optional, and keep what was there: the previous version of the form, live
-- until the new code is, does not send them.
drop function public.resubmit_organization(uuid, text, text, text, jsonb, text, text, text);
create function public.resubmit_organization(
  p_org_id uuid, p_name text, p_legal_id text, p_website text, p_socials jsonb,
  p_description text, p_city text, p_region text,
  p_contact_role text default null, p_contact_phone text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.organizations set
    name = p_name, legal_id = p_legal_id, website = p_website, socials = coalesce(p_socials, '{}'),
    description = p_description, city = p_city, region = p_region,
    contact_role = coalesce(p_contact_role, contact_role),
    contact_phone = coalesce(p_contact_phone, contact_phone),
    status = 'pending', rejection_reason = null
  where id = p_org_id and owner_user_id = (select auth.uid()) and status = 'rejected';
  if not found then
    raise exception 'only the owner can resubmit a rejected organization' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.resubmit_organization(uuid, text, text, text, jsonb, text, text, text, text, text) from public, anon;
grant execute on function public.resubmit_organization(uuid, text, text, text, jsonb, text, text, text, text, text) to authenticated;

-- The same as before, with the role and the phone at the end.
drop function public.pending_organizations();
create function public.pending_organizations()
returns table (
  id uuid, name text, legal_id text, website text, socials jsonb, description text,
  city text, region text, created_at timestamptz, decided_at timestamptz,
  account_name text, account_email text, account_created_at timestamptz,
  contact_role text, contact_phone text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select g.id, g.name, g.legal_id, g.website, g.socials, g.description, g.city, g.region,
      g.created_at, g.decided_at, u.name::text, u.email::text, u."createdAt",
      g.contact_role, g.contact_phone
    from public.organizations g
    left join auth."user" u on u.id = g.owner_user_id
    where g.status = 'pending'
    order by g.created_at;
end;
$$;
revoke execute on function public.pending_organizations() from public, anon;
grant execute on function public.pending_organizations() to authenticated;

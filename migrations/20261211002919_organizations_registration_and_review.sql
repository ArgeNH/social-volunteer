-- One organization per user; sample organizations (owner null) are exempt since nulls are distinct.
alter table public.organizations add constraint organizations_owner_user_id_key unique (owner_user_id);

-- Registering an organization makes its creator the owner member atomically; clients no longer insert members.
create function public.add_organization_owner() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.owner_user_id is not null then
    insert into public.org_members (org_id, user_id, role) values (new.id, new.owner_user_id, 'owner');
  end if;
  return null;
end;
$$;
revoke execute on function public.add_organization_owner() from public, anon, authenticated;

create trigger organizations_add_owner after insert on public.organizations
  for each row execute function public.add_organization_owner();

drop policy "org_members_insert_owner" on public.org_members;
revoke insert on public.org_members from authenticated;

create function public.admin_decide_organization(
  p_org_id uuid, p_decision public.org_status, p_reason text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_decision not in ('verified', 'rejected') then
    raise exception 'decision must be verified or rejected' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'a rejection needs a reason' using errcode = '22023';
  end if;
  update public.organizations set
    status = p_decision,
    verified_at = case when p_decision = 'verified' then now() end,
    rejection_reason = case when p_decision = 'rejected' then trim(p_reason) end
  where id = p_org_id;
  if not found then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.admin_decide_organization(uuid, public.org_status, text) from public, anon;
grant execute on function public.admin_decide_organization(uuid, public.org_status, text) to authenticated;

-- Owners fix a rejected organization (name and legal id included) and send it back to review.
create function public.resubmit_organization(
  p_org_id uuid, p_name text, p_legal_id text, p_website text, p_socials jsonb,
  p_description text, p_city text, p_region text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.organizations set
    name = p_name, legal_id = p_legal_id, website = p_website, socials = coalesce(p_socials, '{}'),
    description = p_description, city = p_city, region = p_region,
    status = 'pending', rejection_reason = null
  where id = p_org_id and owner_user_id = (select auth.uid()) and status = 'rejected';
  if not found then
    raise exception 'only the owner can resubmit a rejected organization' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.resubmit_organization(uuid, text, text, text, jsonb, text, text, text) from public, anon;
grant execute on function public.resubmit_organization(uuid, text, text, text, jsonb, text, text, text) to authenticated;

create function public.pending_organizations() returns setof public.organizations
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query select * from public.organizations where status = 'pending' order by created_at;
end;
$$;
revoke execute on function public.pending_organizations() from public, anon;
grant execute on function public.pending_organizations() to authenticated;

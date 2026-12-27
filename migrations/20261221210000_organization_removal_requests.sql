-- An Unclaimed Organization can ask not to appear, without anyone managing it (#76).
-- Approving it leaves the organization 'rejected' with no owner. Every public surface already asks for
-- 'verified', and the seed skips a rejected organization without an owner, so it never comes back.
create type public.claim_kind as enum ('manage', 'remove');

alter table public.organization_claims
  add column kind public.claim_kind not null default 'manage',
  alter column legal_id drop not null,
  add constraint organization_claims_manage_needs_legal_id
    check (kind = 'remove' or legal_id is not null);
comment on column public.organization_claims.reason is
  'Written by the admin, or a code: other_approved (another claim won), org_removed (it asked not to appear).';

-- Dropped, not replaced: another parameter would leave two functions with the same name.
drop function public.request_organization_claim(uuid, text, text, text, text);
create function public.request_organization_claim(
  p_org_id uuid, p_role_title text, p_email text, p_legal_id text default null,
  p_message text default null, p_kind public.claim_kind default 'manage'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- The lock waits for a decision in progress, so no claim is left pending on a decided organization.
  perform 1 from public.organizations
    where id = p_org_id and owner_user_id is null and not is_sample and status = 'verified'
    for share;
  if not found then
    raise exception 'not_claimable' using errcode = 'P0001';
  end if;
  -- One organization per account; asking for a removal hands nothing over.
  if p_kind = 'manage' and exists (select from public.organizations where owner_user_id = v_uid) then
    raise exception 'has_organization' using errcode = 'P0001';
  end if;
  insert into public.organization_claims
      (organization_id, requester_id, kind, role_title, legal_id, email, message)
    values (p_org_id, v_uid, p_kind, btrim(p_role_title),
      case when p_kind = 'manage' then btrim(p_legal_id) end, lower(btrim(p_email)),
      nullif(btrim(p_message), ''))
    on conflict (organization_id, requester_id) where status = 'pending' do nothing
    returning id into v_id;
  if v_id is null then
    raise exception 'already_pending' using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

drop function public.admin_open_claims();
create function public.admin_open_claims()
returns table (
  id uuid, organization_id uuid, org_name text, org_website text, org_city text,
  kind public.claim_kind, role_title text, legal_id text, email text, message text,
  account_name text, account_email text, created_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select c.id, c.organization_id, g.name, g.website, g.city, c.kind, c.role_title, c.legal_id,
      c.email, c.message, u.name::text, u.email::text, c.created_at
    from public.organization_claims c
    join public.organizations g on g.id = c.organization_id
    join auth."user" u on u.id = c.requester_id
    where c.status = 'pending'
    order by g.name, c.created_at;
end;
$$;

-- A removed organization is hidden from its requester too, so its name comes from here.
create function public.my_claims()
returns table (
  id uuid, organization_id uuid, org_name text, kind public.claim_kind,
  status public.claim_status, reason text, created_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id, c.organization_id, g.name, c.kind, c.status, c.reason, c.created_at
  from public.organization_claims c
  join public.organizations g on g.id = c.organization_id
  where c.requester_id = (select auth.uid())
  order by c.created_at desc;
$$;

create or replace function public.admin_decide_claim(
  p_id uuid, p_decision public.claim_status, p_reason text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org public.organizations;
  v_claim public.organization_claims;
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'pending' then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(btrim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  -- Locking the organization first makes two decisions about it run one after the other.
  select g.* into v_org from public.organizations g
    where g.id = (select c.organization_id from public.organization_claims c where c.id = p_id)
    for update;
  select c.* into v_claim from public.organization_claims c where c.id = p_id for update;
  if v_claim.id is null or v_claim.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;

  if p_decision = 'rejected' then
    update public.organization_claims
      set status = 'rejected', reason = btrim(p_reason), decided_at = now() where id = p_id;
    return;
  end if;

  if v_org.owner_user_id is not null or v_org.is_sample or v_org.status <> 'verified' then
    raise exception 'not_claimable' using errcode = 'P0001';
  end if;
  if v_claim.kind = 'remove' then
    update public.organizations set status = 'rejected' where id = v_org.id;
    update public.opportunities set status = 'closed'
      where org_id = v_org.id and status <> 'closed';
  else
    begin
      update public.organizations
        set owner_user_id = v_claim.requester_id, legal_id = v_claim.legal_id, verified_at = now()
        where id = v_org.id;
    exception when unique_violation then
      -- One organization per account, also when two approvals of the same person race.
      raise exception 'has_organization' using errcode = 'P0001';
    end;
    insert into public.org_members (org_id, user_id, role)
      values (v_org.id, v_claim.requester_id, 'owner')
      on conflict (org_id, user_id) do update set role = 'owner';
  end if;
  update public.organization_claims set status = 'approved', decided_at = now() where id = p_id;
  update public.organization_claims
    set status = 'rejected', decided_at = now(),
      reason = case v_claim.kind when 'remove' then 'org_removed' else 'other_approved' end
    where organization_id = v_org.id and status = 'pending';
end;
$$;

drop function public.claim_decision_recipients(uuid);
-- The decided claim, plus the ones its approval rejected: same transaction, so same decided_at.
create function public.claim_decision_recipients(p_claim_id uuid)
returns table (
  claim_id uuid, kind public.claim_kind, status public.claim_status, reason text,
  decided_at timestamptz, email text, locale text, organization_id uuid, org_name text
)
language sql stable security definer set search_path = public, pg_temp as $$
  -- The account's address, not the institutional one: that one is typed and never confirmed.
  select c.id, c.kind, c.status, c.reason, c.decided_at, u.email::text, coalesce(p.locale, 'es'),
    g.id, g.name
  from public.organization_claims d
  join public.organization_claims c on c.id = d.id
    or (d.status = 'approved' and c.organization_id = d.organization_id
      and c.reason in ('other_approved', 'org_removed') and c.decided_at = d.decided_at)
  join public.organizations g on g.id = c.organization_id
  join auth."user" u on u.id = c.requester_id
  left join public.profiles p on p.user_id = c.requester_id
  where d.id = p_claim_id and d.status <> 'pending';
$$;

revoke execute on function public.request_organization_claim(uuid, text, text, text, text, public.claim_kind) from public, anon;
revoke execute on function public.admin_open_claims() from public, anon;
revoke execute on function public.my_claims() from public, anon;
revoke execute on function public.claim_decision_recipients(uuid) from public, anon, authenticated;
grant execute on function public.request_organization_claim(uuid, text, text, text, text, public.claim_kind) to authenticated;
grant execute on function public.admin_open_claims() to authenticated;
grant execute on function public.my_claims() to authenticated;
grant execute on function public.claim_decision_recipients(uuid) to service_role;

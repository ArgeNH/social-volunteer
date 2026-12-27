-- A person asks to represent an Unclaimed Organization and an admin decides (#73).
create type public.claim_status as enum ('pending', 'approved', 'rejected');

create table public.organization_claims (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  requester_id    text not null references auth."user"(id) on delete cascade,
  role_title      text not null check (length(role_title) between 2 and 80),
  legal_id        text not null check (legal_id ~ '^[0-9A-Za-z.\-]{5,30}$'),
  email           text not null check (length(email) between 5 and 254),
  message         text check (length(message) <= 1000),
  status          public.claim_status not null default 'pending',
  -- Written by the admin; 'other_approved' when another claim of the organization won.
  reason          text,
  created_at      timestamptz not null default now(),
  decided_at      timestamptz,
  check (status <> 'rejected' or reason is not null)
);
create unique index organization_claims_one_pending
  on public.organization_claims (organization_id, requester_id) where status = 'pending';
create index organization_claims_requester_idx on public.organization_claims (requester_id);

-- Requesters read their own; everything else goes through the functions below.
alter table public.organization_claims enable row level security;
create policy "organization_claims_select_own" on public.organization_claims for select
  to authenticated using (requester_id = (select auth.uid()));
revoke all on public.organization_claims from public, anon, authenticated;
grant select on public.organization_claims to authenticated;

create function public.request_organization_claim(
  p_org_id uuid, p_role_title text, p_legal_id text, p_email text, p_message text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select from public.organizations
      where id = p_org_id and owner_user_id is null and not is_sample and status = 'verified') then
    raise exception 'not_claimable' using errcode = 'P0001';
  end if;
  if exists (select from public.organizations where owner_user_id = v_uid) then
    raise exception 'has_organization' using errcode = 'P0001';
  end if;
  insert into public.organization_claims
      (organization_id, requester_id, role_title, legal_id, email, message)
    values (p_org_id, v_uid, btrim(p_role_title), btrim(p_legal_id), lower(btrim(p_email)),
      nullif(btrim(p_message), ''))
    on conflict (organization_id, requester_id) where status = 'pending' do nothing
    returning id into v_id;
  if v_id is null then
    raise exception 'already_pending' using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

create function public.admin_open_claims()
returns table (
  id uuid, organization_id uuid, org_name text, org_website text, org_city text,
  role_title text, legal_id text, email text, message text,
  account_name text, account_email text, created_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select c.id, c.organization_id, g.name, g.website, g.city, c.role_title, c.legal_id, c.email,
      c.message, u.name::text, u.email::text, c.created_at
    from public.organization_claims c
    join public.organizations g on g.id = c.organization_id
    join auth."user" u on u.id = c.requester_id
    where c.status = 'pending'
    order by g.name, c.created_at;
end;
$$;

create function public.admin_decide_claim(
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
  update public.organization_claims set status = 'approved', decided_at = now() where id = p_id;
  update public.organization_claims
    set status = 'rejected', reason = 'other_approved', decided_at = now()
    where organization_id = v_org.id and status = 'pending';
end;
$$;

revoke execute on function public.request_organization_claim(uuid, text, text, text, text) from public, anon;
revoke execute on function public.admin_open_claims() from public, anon;
revoke execute on function public.admin_decide_claim(uuid, public.claim_status, text) from public, anon;
grant execute on function public.request_organization_claim(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_open_claims() to authenticated;
grant execute on function public.admin_decide_claim(uuid, public.claim_status, text) to authenticated;

-- A Public Call takes sign-ups at its own site, also once its organization has an administrator.
create or replace function public.apply_to_session(p_session_id uuid, p_message text default null)
returns table (application_id uuid, status public.application_status)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare
  v_uid text := (select auth.uid());
  v_session public.opportunity_sessions;
  v_opp public.opportunities;
  v_existing public.applications;
  v_status public.application_status;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- The lock serializes applications to one session; the count below runs after it.
  select s.* into v_session from public.opportunity_sessions s where s.id = p_session_id for update;
  if not found or v_session.starts_at <= now() then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  select o.* into v_opp from public.opportunities o where o.id = v_session.opportunity_id;
  if v_opp.status <> 'published' or v_opp.is_sample or v_opp.source_url is not null
     or not exists (select 1 from public.organizations g where g.id = v_opp.org_id and g.status = 'verified'
                    and g.owner_user_id is not null) then
    raise exception 'session_not_open' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles p where p.user_id = v_uid and p.adult_confirmed_at is not null) then
    raise exception 'adult_required' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.org_members m where m.org_id = v_opp.org_id and m.user_id = v_uid) then
    raise exception 'own_organization' using errcode = 'P0001';
  end if;
  select a.* into v_existing from public.applications a
    where a.session_id = p_session_id and a.volunteer_id = v_uid;
  if found and v_existing.status <> 'cancelled' then
    raise exception 'already_applied' using errcode = 'P0001';
  end if;

  v_status := case
    when v_opp.auto_approve and (select count(*) from public.applications a
      where a.session_id = p_session_id and a.status = 'approved') < v_session.spots_total
    then 'approved' else 'pending' end;

  if v_existing.id is not null then
    update public.applications a
      set status = v_status, message = p_message, applied_at = now(), decided_at = null
      where a.id = v_existing.id;
    v_id := v_existing.id;
  else
    insert into public.applications (session_id, volunteer_id, status, message)
      values (p_session_id, v_uid, v_status, p_message)
      returning id into v_id;
  end if;

  return query select v_id, v_status;
end;
$$;

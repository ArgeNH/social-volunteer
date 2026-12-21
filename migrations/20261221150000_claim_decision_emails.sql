-- The decision on a Claim goes out by email, through the same log as the application emails (#74).
alter table public.email_log
  alter column application_id drop not null,
  -- A claim is decided once, so one row per claim is what keeps its email from going out twice.
  add column claim_id uuid unique references public.organization_claims(id) on delete cascade,
  add constraint email_log_one_subject check (num_nonnulls(application_id, claim_id) = 1);

-- The decided claim, plus the ones its approval rejected: same transaction, so same decided_at.
create function public.claim_decision_recipients(p_claim_id uuid)
returns table (
  claim_id uuid, status public.claim_status, reason text, decided_at timestamptz,
  email text, locale text, organization_id uuid, org_name text
)
language sql stable security definer set search_path = public, pg_temp as $$
  -- The account's address, not the institutional one: that one is typed and never confirmed.
  select c.id, c.status, c.reason, c.decided_at, u.email::text, coalesce(p.locale, 'es'),
    g.id, g.name
  from public.organization_claims d
  join public.organization_claims c on c.id = d.id
    or (d.status = 'approved' and c.organization_id = d.organization_id
      and c.reason = 'other_approved' and c.decided_at = d.decided_at)
  join public.organizations g on g.id = c.organization_id
  join auth."user" u on u.id = c.requester_id
  left join public.profiles p on p.user_id = c.requester_id
  where d.id = p_claim_id and d.status <> 'pending';
$$;
revoke execute on function public.claim_decision_recipients(uuid) from public, anon, authenticated;
grant execute on function public.claim_decision_recipients(uuid) to service_role;

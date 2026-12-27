-- The decision on an organization goes out by email, and admins hear about what awaits them (#105).

-- When an admin last decided. Not granted: nobody reads it through the API.
alter table public.organizations add column decided_at timestamptz;

create or replace function public.admin_decide_organization(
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
    decided_at = now(),
    verified_at = case when p_decision = 'verified' then now() end,
    rejection_reason = case when p_decision = 'rejected' then trim(p_reason) end
  where id = p_org_id and status = 'pending';
  if not found then
    raise exception 'organization not found or not pending' using errcode = 'P0002';
  end if;
end;
$$;

alter table public.email_log
  add column organization_id uuid references public.organizations(id) on delete cascade,
  -- No foreign key, like reports.target_id: an opportunity or a review.
  add column report_target_id uuid,
  -- A claim now has two emails: to the admins when it arrives and to its requester when decided.
  drop constraint email_log_claim_id_key,
  drop constraint email_log_one_subject,
  add constraint email_log_one_subject
    check (num_nonnulls(application_id, claim_id, organization_id, report_target_id) = 1),
  drop constraint email_log_kind_check,
  add constraint email_log_kind_check check (kind in
    ('received', 'approved', 'rejected', 'reminder', 'cancelled', 'moved', 'to_review'));
-- Applications keep their own key. Here the recipient counts: there can be several admins.
create unique index email_log_once on public.email_log
  (kind, claim_id, organization_id, report_target_id, cycle, recipient) nulls not distinct
  where application_id is null;

create function public.organization_decision_recipient(p_org_id uuid)
returns table (
  status public.org_status, reason text, decided_at timestamptz,
  email text, locale text, org_name text
)
language sql stable security definer set search_path = public, pg_temp as $$
  select g.status, g.rejection_reason, g.decided_at, u.email::text, coalesce(p.locale, 'es'), g.name
  from public.organizations g
  join auth."user" u on u.id = g.owner_user_id
  left join public.profiles p on p.user_id = g.owner_user_id
  where g.id = p_org_id and g.status <> 'pending' and g.decided_at is not null;
$$;

-- What awaits an admin, once per admin. The cycle is what a second email would need to be new:
-- the organization was sent again after a rejection, or the target was reported again once resolved.
create function public.review_request_recipients(p_subject text, p_id uuid)
returns table (topic text, name text, cycle timestamptz, email text, locale text)
language sql stable security definer set search_path = public, pg_temp as $$
  with subject as (
    select 'organization' as topic, g.name, coalesce(g.decided_at, g.created_at) as cycle
    from public.organizations g
    where p_subject = 'organization' and g.id = p_id and g.status = 'pending'
    union all
    select c.kind::text, g.name, c.created_at
    from public.organization_claims c
    join public.organizations g on g.id = c.organization_id
    where p_subject = 'claim' and c.id = p_id and c.status = 'pending'
    union all
    select r.target_type::text, coalesce(o.title, g.name), min(r.created_at)
    from public.reports r
    left join public.opportunities o on r.target_type = 'opportunity' and o.id = r.target_id
    left join public.reviews rv on r.target_type = 'review' and rv.id = r.target_id
    left join public.organizations g on g.id = rv.organization_id
    where r.target_type::text = p_subject and r.target_id = p_id and r.status = 'open'
    group by r.target_type, o.title, g.name
  )
  select s.topic, s.name, s.cycle, u.email::text, p.locale
  from subject s
  cross join public.profiles p
  join auth."user" u on u.id = p.user_id
  -- A deleted target has no name and nothing to review.
  where p.is_admin and s.name is not null;
$$;

revoke execute on function public.organization_decision_recipient(uuid) from public, anon, authenticated;
revoke execute on function public.review_request_recipients(text, uuid) from public, anon, authenticated;
grant execute on function public.organization_decision_recipient(uuid) to service_role;
grant execute on function public.review_request_recipients(text, uuid) to service_role;

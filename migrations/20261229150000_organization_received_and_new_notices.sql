-- Whoever registers an organization hears that it is under review, and the log takes the seven
-- new notices of #129 (#133). What each one is about, and the cycle that lets it go out again:
--   organization_received  organization_id  when it was sent for review
--   volunteer_cancelled    application_id   the UTC day
--   application_pending    application_id   when the application was created
--   certificate_available  application_id   when the application was created
--   opportunity_hidden     opportunity_id   when it was hidden
--   review_created         review_id        when the review was created
--   hours_to_confirm       session_id       when the session ended
alter table public.email_log
  add column opportunity_id uuid references public.opportunities(id) on delete cascade,
  add column review_id uuid references public.reviews(id) on delete cascade,
  add column session_id uuid references public.opportunity_sessions(id) on delete cascade,
  drop constraint email_log_one_subject,
  add constraint email_log_one_subject check (num_nonnulls(application_id, claim_id,
    organization_id, report_target_id, opportunity_id, review_id, session_id) = 1),
  drop constraint email_log_kind_check,
  add constraint email_log_kind_check check (kind in
    ('received', 'approved', 'rejected', 'reminder', 'cancelled', 'moved', 'to_review',
     'organization_received', 'volunteer_cancelled', 'application_pending',
     'certificate_available', 'opportunity_hidden', 'review_created', 'hours_to_confirm'));

-- With the new subjects: without them, two sessions that end together would count as one email.
drop index public.email_log_once;
create unique index email_log_once on public.email_log
  (kind, claim_id, organization_id, report_target_id, opportunity_id, review_id, session_id,
   cycle, recipient) nulls not distinct
  where application_id is null;

-- The cycle is the one of review_request_recipients: a new one after each rejection.
create function public.organization_received_recipient(p_org_id uuid)
returns table (cycle timestamptz, email text, locale text, org_name text)
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(g.decided_at, g.created_at), u.email::text, coalesce(p.locale, 'es'), g.name
  from public.organizations g
  join auth."user" u on u.id = g.owner_user_id
  left join public.profiles p on p.user_id = g.owner_user_id
  where g.id = p_org_id and g.status = 'pending';
$$;
revoke execute on function public.organization_received_recipient(uuid) from public, anon, authenticated;
grant execute on function public.organization_received_recipient(uuid) to service_role;

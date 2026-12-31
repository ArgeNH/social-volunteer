-- One notice per application and day could leave the owner with the wrong idea (#148): expecting
-- someone who canceled, or believing that someone who applied again had canceled. applied_at
-- identifies each attempt, because applying again renews it and clears decided_at.
--   received_cycle         the attempt when the last the owner heard is a cancellation; else the day
--   approved_cancel_cycle  the attempt, for canceling an approved application
--   pending_cancel_cycle   the day, for canceling a pending one
-- After three cancellations told in one UTC day the first two go back to one a day: nobody can flood
-- the owner where applications are approved automatically. Never for what the owner has to decide,
-- or already approved.
drop function public.application_recipients(uuid);
create function public.application_recipients(p_application_id uuid)
returns table (
  created_at timestamptz, applied_at timestamptz, received_cycle timestamptz,
  approved_cancel_cycle timestamptz, pending_cancel_cycle timestamptz, owner_email text,
  owner_locale text, volunteer_email text, volunteer_locale text, volunteer_name text,
  opportunity_id uuid, opportunity_title text, org_name text, starts_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.created_at, a.applied_at,
    case when told.cancelled_at > coalesce(told.received_at, '-infinity')
        and (a.status = 'pending' or told.cancellations_today < 3)
      then a.applied_at else date_trunc('day', a.applied_at, 'UTC') end,
    case when a.decided_at is not null or told.cancellations_today < 3
      then a.applied_at else date_trunc('day', now(), 'UTC') end,
    date_trunc('day', now(), 'UTC'),
    ou.email::text, coalesce(op.locale, 'es'), vu.email::text, coalesce(vp.locale, 'es'),
    coalesce(vp.display_name, vu.name)::text, o.id, o.title, g.name, s.starts_at
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" vu on vu.id = a.volunteer_id
  left join auth."user" ou on ou.id = g.owner_user_id
  left join public.profiles vp on vp.user_id = a.volunteer_id
  left join public.profiles op on op.user_id = g.owner_user_id
  -- Without the rows this attempt has as its cycle: a repeated email has to find itself.
  cross join lateral (
    select max(l.sent_at) filter (where l.kind = 'volunteer_cancelled') as cancelled_at,
      max(l.sent_at) filter (where l.kind = 'received') as received_at,
      count(*) filter (where l.kind = 'volunteer_cancelled'
        and l.sent_at >= date_trunc('day', now(), 'UTC')) as cancellations_today
    from public.email_log l
    where l.application_id = a.id and l.cycle <> a.applied_at
  ) told
  where a.id = p_application_id;
$$;
revoke execute on function public.application_recipients(uuid) from public, anon, authenticated;
grant execute on function public.application_recipients(uuid) to service_role;

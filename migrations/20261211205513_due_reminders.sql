-- Approved volunteers get one reminder for sessions starting within the next 24 hours.
-- shortcut: failed reminders are not retried (any email_log row for the cycle excludes the application);
-- upgrade by excluding only rows with sent_at is not null and letting sendApplicationEmail re-send an errored row.
create function public.due_reminders()
returns table (
  application_id uuid, cycle timestamptz, email text, locale text, opportunity_title text,
  org_name text, starts_at timestamptz, opportunity_id uuid
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, a.applied_at, vu.email::text, coalesce(vp.locale, 'es'), o.title, g.name,
    s.starts_at, o.id
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" vu on vu.id = a.volunteer_id
  left join public.profiles vp on vp.user_id = a.volunteer_id
  where a.status = 'approved'
    and s.starts_at > now() and s.starts_at <= now() + interval '24 hours'
    and not exists (
      select 1 from public.email_log l
      where l.kind = 'reminder' and l.application_id = a.id and l.cycle = a.applied_at);
$$;
revoke execute on function public.due_reminders() from public, anon, authenticated;
grant execute on function public.due_reminders() to service_role;

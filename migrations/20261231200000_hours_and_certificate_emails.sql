-- The owner is reminded of a date that ended without all its hours, the volunteer hears that they can
-- get their Certificate, and the hourly job sends again what failed (#136).

-- The email as it was written, only while it waits to be sent again. In two steps, so that rows
-- from before have no date and are never taken for recent.
alter table public.email_log add column message jsonb, add column created_at timestamptz;
alter table public.email_log alter column created_at set default now();

-- Dates that ended before the launch are never reminded: each one counts as already told.
insert into public.email_log (kind, session_id, cycle, recipient)
  select 'hours_to_confirm', id, ends_at, 'before launch'
  from public.opportunity_sessions where ends_at <= now();

-- True when the hours go above zero from none: that is when the volunteer can get a Certificate.
drop function public.confirm_hours(uuid, numeric);
create function public.confirm_hours(p_id uuid, p_hours numeric) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_before numeric;
  v_after numeric;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_hours is null or p_hours < 0 then
    raise exception 'invalid_hours' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public.org_members m on m.org_id = o.org_id and m.user_id = (select auth.uid())
    where a.id = p_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select coalesce(a.hours, 0) into v_before from public.applications a where a.id = p_id for update;
  update public.applications a set hours = p_hours, hours_confirmed_at = now()
    from public.opportunity_sessions s
    where a.id = p_id and s.id = a.session_id and a.status = 'approved' and s.ends_at <= now()
    returning a.hours into v_after;
  if not found then
    raise exception 'hours_not_confirmable' using errcode = 'P0001';
  end if;
  return v_before = 0 and v_after > 0;
end;
$$;
revoke execute on function public.confirm_hours(uuid, numeric) from public, anon;
grant execute on function public.confirm_hours(uuid, numeric) to authenticated;

-- Dates that ended with approved volunteers and no hours, zero being a confirmation. Once per date:
-- one that failed is due again, and stops being so when the hours are confirmed.
create function public.due_hours_reminders()
returns table (
  session_id uuid, cycle timestamptz, email text, locale text, org_name text,
  opportunity_title text, starts_at timestamptz, volunteers int
)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.ends_at, u.email::text, coalesce(p.locale, 'es'), g.name, o.title, s.starts_at,
    count(*)::int
  from public.opportunity_sessions s
  join public.applications a on a.session_id = s.id and a.status = 'approved' and a.hours is null
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" u on u.id = g.owner_user_id
  left join public.profiles p on p.user_id = g.owner_user_id
  where s.ends_at <= now()
    and not exists (
      select from public.email_log l
      where l.kind = 'hours_to_confirm' and l.session_id = s.id and l.error is null)
  group by s.id, u.email, p.locale, g.name, o.title;
$$;
revoke execute on function public.due_hours_reminders() from public, anon, authenticated;
grant execute on function public.due_hours_reminders() to service_role;

-- Same as before, except that a reminder that failed is due again.
create or replace function public.due_reminders()
returns table (
  application_id uuid, cycle timestamptz, email text, locale text, volunteer_name text,
  opportunity_title text, org_name text, starts_at timestamptz, opportunity_id uuid
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, greatest(a.applied_at, a.moved_at), vu.email::text, coalesce(vp.locale, 'es'),
    coalesce(vp.display_name, vu.name)::text, o.title, g.name, s.starts_at, o.id
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" vu on vu.id = a.volunteer_id
  left join public.profiles vp on vp.user_id = a.volunteer_id
  where a.status = 'approved' and o.status = 'published' and o.hidden_at is null
    and s.starts_at > now() and s.starts_at <= now() + interval '24 hours'
    and not exists (
      select 1 from public.email_log l
      where l.kind = 'reminder' and l.application_id = a.id
        and l.cycle = greatest(a.applied_at, a.moved_at) and l.error is null);
$$;

-- Takes the emails that failed in the last day, clearing their error so that two runs never take the
-- same one, and forgets the text of older ones. Reminders are not here: their own lists repeat them.
-- shortcut: 20 per run, enough for a short outage; raise it if a day of failures ever exceeds 480.
create function public.take_failed_emails()
returns table (id bigint, recipient text, message jsonb)
language sql volatile security definer set search_path = public, pg_temp as $$
  update public.email_log set message = null
    where message is not null and created_at <= now() - interval '1 day';
  update public.email_log e set error = null
    where e.id in (
      select l.id from public.email_log l
      where l.error is not null and l.message is not null and l.sent_at is null
        and l.created_at > now() - interval '1 day'
        and l.kind not in ('reminder', 'hours_to_confirm')
        -- Newer news about the same thing makes it old. For an application, only if they went out:
        -- its status below tells which of the ones that failed is still true.
        and not exists (
          select from public.email_log n
          where n.id > l.id and n.recipient = l.recipient
            and (n.sent_at is not null or l.application_id is null)
            and (n.application_id, n.claim_id, n.organization_id, n.report_target_id,
                n.opportunity_id, n.review_id)
              is not distinct from (l.application_id, l.claim_id, l.organization_id,
                l.report_target_id, l.opportunity_id, l.review_id))
        and not exists (
          select from public.applications a
          where a.id = l.application_id and not case l.kind
            when 'received' then a.status in ('pending', 'approved')
            when 'application_pending' then a.status = 'pending'
            when 'approved' then a.status = 'approved'
            when 'rejected' then a.status = 'rejected'
            when 'moved' then a.status in ('pending', 'approved')
            when 'volunteer_cancelled' then a.status = 'cancelled'
            when 'certificate_available' then coalesce(a.hours, 0) > 0
            else true end)
      order by l.id limit 20 for update skip locked)
    returning e.id, e.recipient, e.message;
$$;
revoke execute on function public.take_failed_emails() from public, anon, authenticated;
grant execute on function public.take_failed_emails() to service_role;

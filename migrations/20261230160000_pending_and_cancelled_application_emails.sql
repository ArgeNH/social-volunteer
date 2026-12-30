-- The owner hears when a volunteer cancels, and whether that opened a spot (#134). The status it had
-- is only known here, under the lock. Nothing else changes: cancelled_at and cancelled_by stay null,
-- which is how change_notices and my_applications know that the volunteer did it.
drop function public.cancel_application(uuid);
create function public.cancel_application(p_id uuid) returns public.application_status
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_starts_at timestamptz;
  v_status public.application_status;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select s.starts_at, a.status into v_starts_at, v_status
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  where a.id = p_id and a.volunteer_id = v_uid and a.status in ('pending', 'approved')
  for update of a;

  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if v_starts_at <= now() then
    raise exception 'session_started' using errcode = 'P0001';
  end if;

  update public.applications set status = 'cancelled' where id = p_id;
  return v_status;
end;
$$;
revoke execute on function public.cancel_application(uuid) from public, anon;
grant execute on function public.cancel_application(uuid) to authenticated;

-- With created_at: applied_at changes when someone cancels and applies again.
drop function public.application_recipients(uuid);
create function public.application_recipients(p_application_id uuid)
returns table (
  created_at timestamptz, applied_at timestamptz, owner_email text, owner_locale text,
  volunteer_email text, volunteer_locale text, volunteer_name text, opportunity_id uuid,
  opportunity_title text, org_name text, starts_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.created_at, a.applied_at, ou.email::text, coalesce(op.locale, 'es'), vu.email::text,
    coalesce(vp.locale, 'es'), coalesce(vp.display_name, vu.name)::text, o.id, o.title, g.name,
    s.starts_at
  from public.applications a
  join public.opportunity_sessions s on s.id = a.session_id
  join public.opportunities o on o.id = s.opportunity_id
  join public.organizations g on g.id = o.org_id
  join auth."user" vu on vu.id = a.volunteer_id
  left join auth."user" ou on ou.id = g.owner_user_id
  left join public.profiles vp on vp.user_id = a.volunteer_id
  left join public.profiles op on op.user_id = g.owner_user_id
  where a.id = p_application_id;
$$;
revoke execute on function public.application_recipients(uuid) from public, anon, authenticated;
grant execute on function public.application_recipients(uuid) to service_role;

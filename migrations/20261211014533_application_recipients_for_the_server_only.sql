-- Review fix: emails never reach the browser through apply/decide. Only the server
-- (service_role) reads recipients, to send notifications.
drop function public.apply_to_session(uuid, text);
drop function public.decide_application(uuid, public.application_status);

create function public.apply_to_session(p_session_id uuid, p_message text default null)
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
  if v_opp.status <> 'published' or v_opp.is_sample
     or not exists (select 1 from public.organizations g where g.id = v_opp.org_id and g.status = 'verified') then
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
revoke execute on function public.apply_to_session(uuid, text) from public, anon;
grant execute on function public.apply_to_session(uuid, text) to authenticated;

create function public.decide_application(p_id uuid, p_decision public.application_status)
returns public.application_status
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_session_id uuid;
  v_app public.applications;
  v_org_id uuid;
  v_spots int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected' using errcode = '22023';
  end if;
  select a.session_id into v_session_id from public.applications a where a.id = p_id;
  -- Same lock order as apply_to_session: session first, then the application.
  select o.org_id, s.spots_total into v_org_id, v_spots
    from public.opportunity_sessions s join public.opportunities o on o.id = s.opportunity_id
    where s.id = v_session_id for update of s;
  if not found or not exists (
    select 1 from public.org_members m where m.org_id = v_org_id and m.user_id = v_uid) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select a.* into v_app from public.applications a where a.id = p_id for update;
  if v_app.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if p_decision = 'approved' and (select count(*) from public.applications a
      where a.session_id = v_session_id and a.status = 'approved') >= v_spots then
    raise exception 'no_spots' using errcode = 'P0001';
  end if;
  update public.applications a set status = p_decision, decided_at = now() where a.id = p_id;
  return p_decision;
end;
$$;
revoke execute on function public.decide_application(uuid, public.application_status) from public, anon;
grant execute on function public.decide_application(uuid, public.application_status) to authenticated;

create function public.application_recipients(p_application_id uuid)
returns table (
  applied_at timestamptz, owner_email text, owner_locale text, volunteer_email text,
  volunteer_locale text, volunteer_name text, opportunity_id uuid, opportunity_title text,
  org_name text, starts_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.applied_at, ou.email::text, coalesce(op.locale, 'es'), vu.email::text,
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

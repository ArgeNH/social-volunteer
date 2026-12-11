-- Review fix: an organization without an owner (seeded public calls) has nobody to review
-- applications, so it does not receive them.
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
  if v_opp.status <> 'published' or v_opp.is_sample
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
revoke execute on function public.apply_to_session(uuid, text) from public, anon;
grant execute on function public.apply_to_session(uuid, text) to authenticated;

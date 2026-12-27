-- Applications can only be cancelled before their session starts.
-- Signature is unchanged, so create or replace keeps the existing grants.
create or replace function public.cancel_application(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_starts_at timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select s.starts_at into v_starts_at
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
end;
$$;

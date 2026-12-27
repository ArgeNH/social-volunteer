-- The administrator of an organization decides when a Public Call starts taking applications in
-- Una Mano (#75). Dropping its source link is what stops it from being a Public Call.

-- True once the organization itself wrote the spots. Only checked for Public Calls, whose
-- transcribed dates carry a number of spots nobody confirmed.
alter table public.opportunity_sessions add column spots_confirmed boolean not null default false;

create function public.confirm_session_spots() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  -- The seed and other server-side writes have no user. For users, RLS only lets members write.
  if (select auth.uid()) is not null then
    new.spots_confirmed := true;
  end if;
  return new;
end;
$$;
revoke execute on function public.confirm_session_spots() from public, anon, authenticated;

create trigger opportunity_sessions_confirm_spots
  before insert or update of spots_total on public.opportunity_sessions
  for each row execute function public.confirm_session_spots();

-- Returns what is missing; an empty list means it is on.
create function public.receive_applications_here(p_id uuid) returns text[]
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_opp public.opportunities;
  v_confirmed boolean;
  v_missing text[];
begin
  select o.* into v_opp from public.opportunities o
    join public.organizations g on g.id = o.org_id
    where o.id = p_id and g.owner_user_id = (select auth.uid()) and g.status = 'verified'
      and o.source_url is not null and o.hidden_at is null and not o.is_sample
    for update of o;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- Null without future dates. Every one opens for applications, so every one must be confirmed.
  select bool_and(s.spots_confirmed) into v_confirmed from public.opportunity_sessions s
    where s.opportunity_id = p_id and s.starts_at > now();
  v_missing := array_remove(array[
    case when v_confirmed is null then 'sessions' when not v_confirmed then 'spots' end,
    case when v_opp.duration_hours is null then 'duration_hours' end,
    case when coalesce(v_opp.min_age, 0) < 18 then 'min_age' end,
    case when not v_opp.is_remote and v_opp.lat is null then 'lat' end
  ], null);
  if cardinality(v_missing) = 0 then
    update public.opportunities set source_url = null where id = p_id;
  end if;
  return v_missing;
end;
$$;
revoke execute on function public.receive_applications_here(uuid) from public, anon;
grant execute on function public.receive_applications_here(uuid) to authenticated;

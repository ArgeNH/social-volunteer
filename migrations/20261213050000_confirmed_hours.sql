-- Confirmed Hours live on the application: one value per volunteer and Session.
-- Clients still only read applications; organizations write hours through confirm_hours.
alter table public.applications
  add column hours numeric(5,2) check (hours >= 0),
  add column hours_confirmed_at timestamptz;

create function public.confirm_hours(p_id uuid, p_hours numeric) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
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
  update public.applications a set hours = p_hours, hours_confirmed_at = now()
    from public.opportunity_sessions s
    where a.id = p_id and s.id = a.session_id and a.status = 'approved' and s.ends_at <= now();
  if not found then
    raise exception 'hours_not_confirmable' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.confirm_hours(uuid, numeric) from public, anon;
grant execute on function public.confirm_hours(uuid, numeric) to authenticated;

-- Return types change, so both functions are recreated with the hours columns.
drop function public.org_applications(uuid);
create function public.org_applications(p_org_id uuid)
returns table (
  id uuid, status public.application_status, message text, applied_at timestamptz,
  session_id uuid, starts_at timestamptz, ends_at timestamptz, opportunity_id uuid,
  opportunity_title text, volunteer_name text, volunteer_email text,
  hours numeric, hours_confirmed_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.org_members m
                 where m.org_id = p_org_id and m.user_id = (select auth.uid())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select a.id, a.status, a.message, a.applied_at, s.id, s.starts_at, s.ends_at, o.id, o.title,
      coalesce(p.display_name, u.name)::text,
      case when a.status = 'approved' then u.email::text end,
      a.hours, a.hours_confirmed_at
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join auth."user" u on u.id = a.volunteer_id
    left join public.profiles p on p.user_id = a.volunteer_id
    where o.org_id = p_org_id
    order by a.applied_at desc;
end;
$$;
revoke execute on function public.org_applications(uuid) from public, anon;
grant execute on function public.org_applications(uuid) to authenticated;

drop function public.my_applications();
create function public.my_applications()
returns table (
  id uuid, status public.application_status, applied_at timestamptz, starts_at timestamptz,
  ends_at timestamptz, opportunity_id uuid, opportunity_title text, org_name text, hours numeric
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return query
    select a.id, a.status, a.applied_at, s.starts_at, s.ends_at, o.id, o.title, g.name, a.hours
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public.organizations g on g.id = o.org_id
    where a.volunteer_id = (select auth.uid())
    order by s.starts_at;
end;
$$;
revoke execute on function public.my_applications() from public, anon;
grant execute on function public.my_applications() to authenticated;

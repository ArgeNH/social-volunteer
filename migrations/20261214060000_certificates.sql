-- Certificates are append-only snapshots of a volunteer's Confirmed Hours in one Opportunity.
-- Clients never touch the table: they issue through issue_certificate and read through verify_certificate.
create table public.certificates (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  volunteer_id      text not null references auth."user"(id) on delete cascade,
  opportunity_id    uuid not null references public.opportunities(id) on delete cascade,
  volunteer_name    text not null,
  opportunity_title text not null,
  org_name          text not null,
  session_dates     timestamptz[] not null,
  total_hours       numeric(7,2) not null check (total_hours > 0),
  issued_at         timestamptz not null default now()
);
create index certificates_volunteer_opportunity_idx
  on public.certificates (volunteer_id, opportunity_id, issued_at desc);

alter table public.certificates enable row level security;
revoke all on public.certificates from public, anon, authenticated;

-- Returns the latest code while the total is unchanged, otherwise issues a new one.
create function public.issue_certificate(p_opportunity_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_total numeric;
  v_dates timestamptz[];
  v_code text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- Serializes concurrent requests of the same volunteer and Opportunity.
  perform pg_advisory_xact_lock(hashtext(v_uid || p_opportunity_id::text));

  select sum(a.hours), array_agg(s.starts_at order by s.starts_at) into v_total, v_dates
    from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    where a.volunteer_id = v_uid and s.opportunity_id = p_opportunity_id
      and a.status = 'approved' and a.hours > 0;
  if v_total is null then
    raise exception 'no_hours' using errcode = 'P0001';
  end if;

  select c.code into v_code from public.certificates c
    where c.volunteer_id = v_uid and c.opportunity_id = p_opportunity_id
      and c.total_hours = v_total
      and c.issued_at = (select max(issued_at) from public.certificates
                         where volunteer_id = v_uid and opportunity_id = p_opportunity_id);
  if v_code is not null then
    return v_code;
  end if;

  insert into public.certificates
    (code, volunteer_id, opportunity_id, volunteer_name, opportunity_title, org_name, session_dates, total_hours)
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), v_uid, o.id,
         coalesce(nullif(p.display_name, ''), u.name), o.title, g.name, v_dates, v_total
    from public.opportunities o
    join public.organizations g on g.id = o.org_id
    join auth."user" u on u.id = v_uid
    left join public.profiles p on p.user_id = v_uid
    where o.id = p_opportunity_id
  returning code into v_code;
  return v_code;
end;
$$;
revoke execute on function public.issue_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

-- Public verification: only what the Certificate states, never contact data.
create function public.verify_certificate(p_code text)
returns table (
  code text, volunteer_name text, opportunity_title text, org_name text,
  session_dates timestamptz[], total_hours numeric, issued_at timestamptz
)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.code, c.volunteer_name, c.opportunity_title, c.org_name, c.session_dates, c.total_hours, c.issued_at
  from public.certificates c where c.code = upper(trim(p_code));
$$;
revoke execute on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

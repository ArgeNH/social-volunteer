-- Reports on opportunities (and later reviews) and the admin moderation that resolves them.

-- A hidden opportunity is closed for good: the organization cannot change hidden_at (no column
-- grant) and the trigger keeps it closed.
alter table public.opportunities add column hidden_at timestamptz;

create function public.keep_hidden_opportunities_closed() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.hidden_at is not null and new.status <> 'closed' then
    raise exception 'opportunity_hidden' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger opportunities_keep_hidden_closed before insert or update on public.opportunities
  for each row execute function public.keep_hidden_opportunities_closed();

drop policy "opportunities_select_public" on public.opportunities;
create policy "opportunities_select_public" on public.opportunities for select
  to anon, authenticated using (
    status = 'published'
    and hidden_at is null
    and org_id in (select id from public.organizations where status = 'verified')
  );

create type public.report_target as enum ('opportunity', 'review');
create type public.report_reason as enum ('scam', 'false_info', 'inappropriate', 'other');
create type public.report_status as enum ('open', 'dismissed', 'actioned');

-- target_id has no foreign key: it points at an opportunity or a review depending on target_type.
create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  target_type public.report_target not null,
  target_id   uuid not null,
  reporter_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  reason      public.report_reason not null,
  details     text check (length(details) <= 500),
  status      public.report_status not null default 'open',
  created_at  timestamptz not null default now(),
  unique (reporter_id, target_type, target_id),
  check (reason <> 'other' or coalesce(length(trim(details)), 0) > 0)
);
create index reports_open_target_idx on public.reports (target_type, target_id) where status = 'open';

alter table public.reports enable row level security;

-- Opportunity reports must point at an opportunity the reporter can see.
create policy "reports_insert_own" on public.reports for insert
  to authenticated with check (
    reporter_id = (select auth.uid())
    and (target_type <> 'opportunity' or target_id in (select id from public.opportunities))
  );
create policy "reports_select_own" on public.reports for select
  to authenticated using (reporter_id = (select auth.uid()));

grant select on public.reports to authenticated;
grant insert (target_type, target_id, reporter_id, reason, details) on public.reports to authenticated;

create function public.admin_open_reports()
returns table (
  target_type public.report_target, target_id uuid, title text, count int,
  reasons public.report_reason[], details text[], first_reported_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select r.target_type, r.target_id, o.title, count(*)::int,
      array_agg(distinct r.reason), coalesce(array_agg(r.details order by r.created_at) filter (where r.details is not null), '{}'),
      min(r.created_at)
    from public.reports r
    left join public.opportunities o on r.target_type = 'opportunity' and o.id = r.target_id
    where r.status = 'open'
    group by r.target_type, r.target_id, o.title
    order by count(*) desc, min(r.created_at);
end;
$$;
revoke execute on function public.admin_open_reports() from public, anon;
grant execute on function public.admin_open_reports() to authenticated;

-- 'dismiss' resolves the target's open reports without changes; 'hide' also hides the target.
create function public.admin_resolve_reports(
  p_target_type public.report_target, p_target_id uuid, p_action text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action not in ('dismiss', 'hide') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  if p_action = 'hide' then
    -- Hiding reviews arrives with #41, which replaces this function.
    if p_target_type <> 'opportunity' then
      raise exception 'not_supported' using errcode = '0A000';
    end if;
    update public.opportunities set hidden_at = now(), status = 'closed' where id = p_target_id;
  end if;
  update public.reports
    set status = case p_action when 'hide' then 'actioned' else 'dismissed' end::public.report_status
    where target_type = p_target_type and target_id = p_target_id and status = 'open';
end;
$$;
revoke execute on function public.admin_resolve_reports(public.report_target, uuid, text) from public, anon;
grant execute on function public.admin_resolve_reports(public.report_target, uuid, text) to authenticated;

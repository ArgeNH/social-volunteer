-- opportunities and their dated sessions; public only when published by a verified organization
create type public.opp_status as enum ('draft', 'published', 'closed');
create type public.schedule_type as enum ('one_off', 'recurring');

create table public.opportunities (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizations(id) on delete cascade,
  title           text not null,
  description     text not null,
  cause           public.cause not null,
  is_remote       boolean not null default false,
  address         text,
  city            text,
  region          text,
  country         text,
  lat             double precision,
  lng             double precision,
  schedule_type   public.schedule_type not null,
  recurrence_text text,
  duration_hours  numeric(4,1) not null,
  min_age         int not null default 18,
  skills          text[] not null default '{}',
  languages       text[] not null default '{es}',
  includes        jsonb not null default '{}',
  contact         text,
  auto_approve    boolean not null default false,
  status          public.opp_status not null default 'draft',
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  check (is_remote or (lat is not null and lng is not null))
);

create table public.opportunity_sessions (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  spots_total    int not null check (spots_total > 0),
  check (ends_at > starts_at)
);

create index opportunities_org_idx on public.opportunities (org_id);
create index opportunities_status_idx on public.opportunities (status);
create index opportunities_cause_idx on public.opportunities (cause);
create index opportunity_sessions_opp_idx on public.opportunity_sessions (opportunity_id);
create index opportunity_sessions_starts_idx on public.opportunity_sessions (starts_at);

alter table public.opportunities enable row level security;
alter table public.opportunity_sessions enable row level security;

create policy "opportunities_select_public" on public.opportunities for select
  to anon, authenticated using (
    status = 'published'
    and org_id in (select id from public.organizations where status = 'verified')
  );
create policy "opportunities_select_member" on public.opportunities for select
  to authenticated using (
    org_id in (select org_id from public.org_members where user_id = (select auth.uid()))
  );
create policy "opportunities_insert_member" on public.opportunities for insert
  to authenticated with check (
    org_id in (select org_id from public.org_members where user_id = (select auth.uid()))
    and (status <> 'published' or org_id in (select id from public.organizations where status = 'verified'))
  );
create policy "opportunities_update_member" on public.opportunities for update
  to authenticated
  using (org_id in (select org_id from public.org_members where user_id = (select auth.uid())))
  with check (
    org_id in (select org_id from public.org_members where user_id = (select auth.uid()))
    and (status <> 'published' or org_id in (select id from public.organizations where status = 'verified'))
  );
create policy "opportunities_delete_member" on public.opportunities for delete
  to authenticated using (
    org_id in (select org_id from public.org_members where user_id = (select auth.uid()))
  );

-- Sessions follow their opportunity: the subquery applies the caller's opportunities policies.
create policy "sessions_select_visible" on public.opportunity_sessions for select
  to anon, authenticated using (opportunity_id in (select id from public.opportunities));
create policy "sessions_insert_member" on public.opportunity_sessions for insert
  to authenticated with check (
    opportunity_id in (select id from public.opportunities where org_id in (
      select org_id from public.org_members where user_id = (select auth.uid())))
  );
create policy "sessions_update_member" on public.opportunity_sessions for update
  to authenticated
  using (opportunity_id in (select id from public.opportunities where org_id in (
    select org_id from public.org_members where user_id = (select auth.uid()))))
  with check (opportunity_id in (select id from public.opportunities where org_id in (
    select org_id from public.org_members where user_id = (select auth.uid()))));
create policy "sessions_delete_member" on public.opportunity_sessions for delete
  to authenticated using (
    opportunity_id in (select id from public.opportunities where org_id in (
      select org_id from public.org_members where user_id = (select auth.uid())))
  );

-- is_sample is set only by the seed (admin).
grant select on public.opportunities, public.opportunity_sessions to anon, authenticated;
grant insert (org_id, title, description, cause, is_remote, address, city, region, country, lat, lng,
  schedule_type, recurrence_text, duration_hours, min_age, skills, languages, includes, contact,
  auto_approve, status) on public.opportunities to authenticated;
grant update (org_id, title, description, cause, is_remote, address, city, region, country, lat, lng,
  schedule_type, recurrence_text, duration_hours, min_age, skills, languages, includes, contact,
  auto_approve, status) on public.opportunities to authenticated;
grant delete on public.opportunities to authenticated;
grant insert (opportunity_id, starts_at, ends_at, spots_total),
  update (opportunity_id, starts_at, ends_at, spots_total)
  on public.opportunity_sessions to authenticated;
grant delete on public.opportunity_sessions to authenticated;

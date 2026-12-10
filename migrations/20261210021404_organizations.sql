-- organizations and their members; only verified organizations are public
create type public.org_status as enum ('pending', 'verified', 'rejected');
create type public.member_role as enum ('owner', 'member');

create table public.organizations (
  id               uuid primary key default gen_random_uuid(),
  owner_user_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  name             text not null,
  legal_id         text not null,
  website          text,
  socials          jsonb not null default '{}',
  description      text not null,
  city             text not null,
  region           text not null,
  country          text not null default 'CO',
  status           public.org_status not null default 'pending',
  rejection_reason text,
  verified_at      timestamptz,
  is_sample        boolean not null default false,
  created_at       timestamptz not null default now()
);

create table public.org_members (
  org_id  uuid not null references public.organizations(id) on delete cascade,
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  role    public.member_role not null,
  primary key (org_id, user_id)
);

create index organizations_owner_idx on public.organizations (owner_user_id);
create index organizations_status_idx on public.organizations (status);
create index org_members_user_idx on public.org_members (user_id);

alter table public.organizations enable row level security;
alter table public.org_members enable row level security;

create policy "organizations_select_verified" on public.organizations for select
  to anon, authenticated using (status = 'verified');
create policy "organizations_select_member" on public.organizations for select
  to authenticated using (
    owner_user_id = (select auth.uid())
    or id in (select org_id from public.org_members where user_id = (select auth.uid()))
  );
create policy "organizations_insert_pending" on public.organizations for insert
  to authenticated with check (owner_user_id = (select auth.uid()) and status = 'pending');
create policy "organizations_update_owner" on public.organizations for update
  to authenticated
  using (id in (select org_id from public.org_members where user_id = (select auth.uid()) and role = 'owner'))
  with check (id in (select org_id from public.org_members where user_id = (select auth.uid()) and role = 'owner'));

create policy "org_members_select_own" on public.org_members for select
  to authenticated using (user_id = (select auth.uid()));
create policy "org_members_insert_owner" on public.org_members for insert
  to authenticated with check (
    user_id = (select auth.uid())
    and role = 'owner'
    and org_id in (select id from public.organizations where owner_user_id = (select auth.uid()))
  );

-- status, verified_at, rejection_reason and is_sample are set only by admins (server side).
grant select on public.organizations to anon, authenticated;
grant insert (name, legal_id, website, socials, description, city, region, country)
  on public.organizations to authenticated;
grant update (name, legal_id, website, socials, description, city, region, country)
  on public.organizations to authenticated;
grant select on public.org_members to authenticated;
grant insert (org_id, role) on public.org_members to authenticated;

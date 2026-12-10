-- profiles: one row per user, private to its owner
create type public.cause as enum (
  'environment', 'animals', 'education', 'health',
  'hunger_poverty', 'equality_inclusion', 'children_elderly', 'emergencies'
);

create table public.profiles (
  user_id            text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name       text,
  locale             text not null default 'es' check (locale in ('es', 'en')),
  home_city          text,
  home_lat           double precision,
  home_lng           double precision,
  favorite_causes    public.cause[] not null default '{}',
  digest_opt_in      boolean not null default false,
  adult_confirmed_at timestamptz,
  is_admin           boolean not null default false,
  created_at         timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Column grants: nobody grants themselves is_admin.
grant select on public.profiles to authenticated;
grant insert (user_id, display_name, locale, home_city, home_lat, home_lng, favorite_causes, digest_opt_in, adult_confirmed_at)
  on public.profiles to authenticated;
grant update (display_name, locale, home_city, home_lat, home_lng, favorite_causes, digest_opt_in, adult_confirmed_at)
  on public.profiles to authenticated;

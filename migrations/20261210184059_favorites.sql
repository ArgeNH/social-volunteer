-- favorites: each user's saved opportunities, private to that user
create table public.favorites (
  user_id        text not null default auth.uid() references auth."user"(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create index favorites_opportunity_idx on public.favorites (opportunity_id);

alter table public.favorites enable row level security;

create policy "favorites_select_own" on public.favorites for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "favorites_insert_own" on public.favorites for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "favorites_delete_own" on public.favorites for delete
  to authenticated using ((select auth.uid()) = user_id);

-- user_id comes from its default: nobody saves a favorite for someone else.
grant select, delete on public.favorites to authenticated;
grant insert (opportunity_id) on public.favorites to authenticated;

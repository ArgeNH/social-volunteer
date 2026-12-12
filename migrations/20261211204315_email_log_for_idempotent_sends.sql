-- email_log: one row per (kind, application, cycle); the unique key is what keeps an email from going out twice
create table public.email_log (
  id             bigint generated always as identity primary key,
  kind           text not null check (kind in ('received','approved','rejected','reminder')),
  application_id uuid not null references public.applications(id) on delete cascade,
  cycle          timestamptz not null,
  recipient      text not null,
  sent_at        timestamptz,
  error          text,
  unique (kind, application_id, cycle)
);

alter table public.email_log enable row level security;

-- No policies and no grants to anon/authenticated: only service_role (server) touches it.
revoke all on public.email_log from public, anon, authenticated;
grant select, insert, update on public.email_log to service_role;

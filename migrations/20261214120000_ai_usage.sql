-- ai_usage: how many model calls each key made in a time bucket. The key is a SHA-256 the server
-- computes (of the client IP for search, of the organization id for import), never the raw value.
create table public.ai_usage (
  kind         text not null check (kind in ('nl_search', 'import')),
  key          text not null,
  bucket_start timestamptz not null,
  count        int not null default 0 check (count >= 0),
  primary key (kind, key, bucket_start)
);

alter table public.ai_usage enable row level security;

-- No policies and no grants to anon/authenticated: only service_role (server) touches it.
revoke all on public.ai_usage from public, anon, authenticated;
grant select, insert, update on public.ai_usage to service_role;

-- Takes one use for p_key in the current hour or day if it is under p_limit, and, when p_daily_cap
-- is given, one use of the kind's global daily row (key '*') too. Returns false, and takes
-- nothing, when either is full. Days follow Bogotá (UTC-5, no DST); hours are the same everywhere.
create function public.take_ai_usage(
  p_kind text,
  p_key text,
  p_window text,
  p_limit int,
  p_daily_cap int default null
)
returns boolean
language plpgsql volatile security invoker
set search_path = public
as $$
declare
  v_day timestamptz := date_trunc('day', now(), 'America/Bogota');
  v_bucket timestamptz;
begin
  if p_window not in ('hour', 'day') then
    raise exception 'invalid window %', p_window using errcode = '22023';
  end if;
  if p_key = '*' then
    raise exception 'reserved key' using errcode = '22023';
  end if;
  v_bucket := case p_window when 'hour' then date_trunc('hour', now()) else v_day end;

  if p_limit < 1 or p_daily_cap < 1 then
    return false;
  end if;

  -- The row lock taken by the upsert serializes concurrent calls on the same key.
  insert into public.ai_usage as u (kind, key, bucket_start, count)
  values (p_kind, p_key, v_bucket, 1)
  on conflict (kind, key, bucket_start) do update set count = u.count + 1
    where u.count < p_limit;
  if not found then
    return false;
  end if;

  if p_daily_cap is not null then
    insert into public.ai_usage as u (kind, key, bucket_start, count)
    values (p_kind, '*', v_day, 1)
    on conflict (kind, key, bucket_start) do update set count = u.count + 1
      where u.count < p_daily_cap;
    if not found then
      -- The cap refused it: give the key its use back.
      update public.ai_usage set count = count - 1
      where kind = p_kind and key = p_key and bucket_start = v_bucket;
      return false;
    end if;
  end if;

  return true;
end;
$$;

revoke execute on function public.take_ai_usage from public, anon, authenticated;
grant execute on function public.take_ai_usage to service_role;

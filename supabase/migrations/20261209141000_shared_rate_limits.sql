-- One rate-limit counter shared by every server (Vercel runs many copies of
-- the app, so a counter kept in memory barely limits anything).
-- Keys are hashed by the app (no raw IP addresses are stored).
-- Only the server (service role) can use this; visitors cannot.

create table if not exists public.api_rate_limits (
  key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;

create index if not exists api_rate_limits_reset_at_idx
  on public.api_rate_limits (reset_at);

-- Adds one hit to a key and says whether it is still under the limit.
-- A new window starts when the old one has ended.
create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, hits integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.api_rate_limits%rowtype;
begin
  insert into public.api_rate_limits as r (key, count, reset_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set count = case when r.reset_at <= v_now then 1 else r.count + 1 end,
        reset_at = case
          when r.reset_at <= v_now then v_now + make_interval(secs => p_window_seconds)
          else r.reset_at
        end
  returning r.* into v_row;

  -- Now and then, clear out windows that ended over a day ago.
  if random() < 0.01 then
    delete from public.api_rate_limits
    where api_rate_limits.reset_at < v_now - interval '1 day';
  end if;

  return query select v_row.count <= p_limit, v_row.count, v_row.reset_at;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

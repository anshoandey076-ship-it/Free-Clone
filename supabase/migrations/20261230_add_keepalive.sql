-- =============================================================================
-- Additive Migration: Anon-safe Keep-Alive Table & RPC (Fixes 401/403 on cron)
-- Safe to re-run in: Supabase Dashboard -> SQL Editor
-- =============================================================================

-- Minimal 1-row public health table with zero user data so cron-job.org or
-- GitHub Actions can keep the free-tier Supabase project awake using the
-- publishable/anon key without loosening RLS on any private user tables.
create table if not exists public.keepalive (
  id integer primary key,
  status text not null default 'ok',
  updated_at timestamptz not null default now()
);

insert into public.keepalive (id, status)
values (1, 'ok')
on conflict (id) do nothing;

grant usage on schema public to anon, authenticated;
grant select on table public.keepalive to anon, authenticated;

alter table public.keepalive enable row level security;

drop policy if exists "Allow anon keepalive read" on public.keepalive;
create policy "Allow anon keepalive read"
  on public.keepalive for select to anon, authenticated
  using (true);

-- Optional RPC endpoint: POST /rest/v1/rpc/keepalive_ping
create or replace function public.keepalive_ping()
returns jsonb
language sql
stable
security invoker
as $$
  select jsonb_build_object(
    'ok', true,
    'rows', (select count(*) from public.keepalive),
    'ts', now()
  );
$$;

grant execute on function public.keepalive_ping() to anon, authenticated;

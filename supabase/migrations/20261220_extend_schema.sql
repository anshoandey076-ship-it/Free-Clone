-- =============================================================================
-- Additive Migration: Followed Artists, Saved Episodes, Listening History &
-- Playlist Track Ordering (Safe to re-run on existing Supabase projects)
-- =============================================================================

-- 1. Add explicit sort position to playlist_songs for drag/button reordering
alter table public.playlist_songs
  add column if not exists position integer not null default 0;

create index if not exists idx_playlist_songs_order
  on public.playlist_songs (playlist_id, position asc, added_at asc);

-- 2. Followed Artists Table
create table if not exists public.followed_artists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  artist_id text not null,
  name text not null,
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  constraint followed_artists_user_artist_unique unique (user_id, artist_id)
);

-- 3. Saved Podcast Episodes & Resume Progress
create table if not exists public.saved_episodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  show_id text not null default '',
  episode_id text not null,
  title text not null,
  show_name text not null default 'Podcast',
  stream_url text not null default '',
  duration integer not null default 0,
  progress_seconds integer not null default 0,
  completed boolean not null default false,
  cover text not null default '',
  published_at text not null default '',
  saved_at timestamptz not null default now(),
  constraint saved_episodes_user_episode_unique unique (user_id, episode_id)
);

-- 4. Listening History (Music + Podcast Episodes)
create table if not exists public.listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type text not null check (item_type in ('track', 'episode')),
  item_id text not null,
  title text not null,
  subtitle text not null default '',
  cover text not null default '',
  played_at timestamptz not null default now()
);

create index if not exists idx_followed_artists_user_id on public.followed_artists (user_id, created_at desc);
create index if not exists idx_saved_episodes_user_id on public.saved_episodes (user_id, saved_at desc);
create index if not exists idx_listening_history_user_id on public.listening_history (user_id, played_at desc);

-- Grants
grant select, insert, update, delete on table public.followed_artists to authenticated;
grant select, insert, update, delete on table public.saved_episodes to authenticated;
grant select, insert, update, delete on table public.listening_history to authenticated;

-- Row Level Security (RLS)
alter table public.followed_artists enable row level security;
alter table public.saved_episodes enable row level security;
alter table public.listening_history enable row level security;

drop policy if exists "Users manage their own followed artists" on public.followed_artists;
create policy "Users manage their own followed artists"
  on public.followed_artists for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own saved episodes" on public.saved_episodes;
create policy "Users manage their own saved episodes"
  on public.saved_episodes for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own listening history" on public.listening_history;
create policy "Users manage their own listening history"
  on public.listening_history for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

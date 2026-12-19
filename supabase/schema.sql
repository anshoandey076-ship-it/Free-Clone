-- =============================================================================
-- VibeStream (Free Spotify Clone) — Supabase Schema with Grants + RLS
-- Paste and run this entire script in: Supabase Dashboard -> SQL Editor
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Liked Songs Table
create table if not exists public.liked_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  song_id text not null,
  title text not null,
  artist text not null default 'Unknown Artist',
  artist_id text not null default '',
  album text not null default 'Single',
  duration integer not null default 0,
  cover text not null default '',
  genre text not null default 'Music',
  created_at timestamptz not null default now(),
  constraint liked_songs_user_song_unique unique (user_id, song_id)
);

-- 2. Custom Playlists Table
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text not null default 'Custom user playlist',
  accent text not null default '#1DB954',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Playlist Songs Join Table (stores full track metadata for cross-device sync)
create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  song_id text not null,
  title text not null,
  artist text not null default 'Unknown Artist',
  artist_id text not null default '',
  album text not null default 'Single',
  duration integer not null default 0,
  cover text not null default '',
  genre text not null default 'Music',
  added_at timestamptz not null default now(),
  constraint playlist_songs_unique unique (playlist_id, song_id)
);

-- Indexes for fast per-user queries
create index if not exists idx_liked_songs_user_id on public.liked_songs (user_id, created_at desc);
create index if not exists idx_playlists_user_id on public.playlists (user_id, created_at desc);
create index if not exists idx_playlist_songs_playlist_id on public.playlist_songs (playlist_id, added_at asc);
create index if not exists idx_playlist_songs_user_id on public.playlist_songs (user_id);

-- =============================================================================
-- CRITICAL: Grant table privileges to signed-in users (fixes error 42501)
-- Row Level Security below still restricts every user to ONLY their own rows.
-- =============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.liked_songs to authenticated;
grant select, insert, update, delete on table public.playlists to authenticated;
grant select, insert, update, delete on table public.playlist_songs to authenticated;

-- =============================================================================
-- Enable Row Level Security (RLS) on all tables
-- =============================================================================
alter table public.liked_songs enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;

-- Drop existing policies so script is safe to re-run
drop policy if exists "Users can view their own liked songs" on public.liked_songs;
drop policy if exists "Users can insert their own liked songs" on public.liked_songs;
drop policy if exists "Users can update their own liked songs" on public.liked_songs;
drop policy if exists "Users can delete their own liked songs" on public.liked_songs;

drop policy if exists "Users can view their own playlists" on public.playlists;
drop policy if exists "Users can insert their own playlists" on public.playlists;
drop policy if exists "Users can update their own playlists" on public.playlists;
drop policy if exists "Users can delete their own playlists" on public.playlists;

drop policy if exists "Users can view their own playlist songs" on public.playlist_songs;
drop policy if exists "Users can insert into their own playlists" on public.playlist_songs;
drop policy if exists "Users can update their own playlist songs" on public.playlist_songs;
drop policy if exists "Users can delete from their own playlists" on public.playlist_songs;

-- Liked Songs Policies
create policy "Users can view their own liked songs"
  on public.liked_songs for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own liked songs"
  on public.liked_songs for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own liked songs"
  on public.liked_songs for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own liked songs"
  on public.liked_songs for delete to authenticated
  using (auth.uid() = user_id);

-- Playlists Policies
create policy "Users can view their own playlists"
  on public.playlists for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own playlists"
  on public.playlists for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own playlists"
  on public.playlists for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own playlists"
  on public.playlists for delete to authenticated
  using (auth.uid() = user_id);

-- Playlist Songs Policies (verifies ownership of parent playlist)
create policy "Users can view their own playlist songs"
  on public.playlist_songs for select to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  );

create policy "Users can insert into their own playlists"
  on public.playlist_songs for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own playlist songs"
  on public.playlist_songs for update to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete from their own playlists"
  on public.playlist_songs for delete to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  );

-- =============================================================================
-- Additive Migration: Playlist sync/reorder lookup indexes
-- Safe to re-run. Additive only; no data changes, no dropped indexes/columns.
-- Apply outside a transaction when possible so CONCURRENTLY could be used later;
-- this release uses plain IF NOT EXISTS builds to stay re-runnable.
-- =============================================================================

-- 1. Lookup the ordered song set for one user's playlist (reorder/render).
create index if not exists idx_playlist_songs_user_playlist_position
  on public.playlist_songs (user_id, playlist_id, position asc, added_at asc);

-- 2. List a user's playlists ordered by recency for sync fetch.
create index if not exists idx_playlists_user_updated
  on public.playlists (user_id, updated_at desc);

-- 3. Cross-playlist check for a song within a single playlist (deduplication).
create index if not exists idx_playlist_songs_playlist_song
  on public.playlist_songs (playlist_id, song_id);

-- =============================================================================
-- Verify after applying (manual release check):
--   select indexname from pg_indexes where schemaname='public'
--   and tablename in ('playlist_songs','playlists');
--   explain analyze select * from public.playlist_songs
--     where user_id = '...' and playlist_id = '...' order by position, added_at;
-- Then run analyze public.playlist_songs; analyze public.playlists;
-- =============================================================================
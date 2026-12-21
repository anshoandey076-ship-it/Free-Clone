-- =============================================================================
-- Migration: Search & Sort indexes (safe to re-run, IF NOT EXISTS)
-- =============================================================================
-- Adds composite indexes to speed up lookups/sorts used by search, playlists,
-- and listening history. Additive only; no data changes.

-- 1. Lookup liked songs by song (e.g. "is this song liked?" / cross-check).
create index if not exists idx_liked_songs_song_id
  on public.liked_songs (song_id);

-- 2. Search/sort playlists by name (per-user name listing + fuzzy name search).
create index if not exists idx_playlists_user_name
  on public.playlists (user_id, name text_pattern_ops);

-- 3. History lookup by item type + id (find when a track/episode was last heard).
create index if not exists idx_listening_history_item
  on public.listening_history (item_type, item_id, played_at desc);

-- 4. Cross-playlist lookup of a song across all a user's playlists.
create index if not exists idx_playlist_songs_song_id
  on public.playlist_songs (song_id);

-- =============================================================================
-- Confirm new indexes exist:
--   \d public.liked_songs
--   \d public.playlists
--   \d public.listening_history
--   \d public.playlist_songs
-- =============================================================================

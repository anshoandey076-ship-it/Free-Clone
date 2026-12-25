import { supabase } from './supabase';

function songToRow(userId, song, extra = {}) {
  return {
    user_id: userId,
    song_id: song.id,
    title: song.title || 'Unknown Track',
    artist: song.artist || 'Unknown Artist',
    artist_id: song.artistId || '',
    album: song.album || 'Single',
    duration: Number.isFinite(Number(song.duration))
      ? Math.round(Number(song.duration))
      : 0,
    cover: song.cover || '',
    genre: song.genre || 'Music',
    ...extra,
  };
}

function rowToSong(row) {
  return {
    id: row.song_id,
    title: row.title || 'Unknown Track',
    artist: row.artist || 'Unknown Artist',
    artistId: row.artist_id || '',
    album: row.album || 'Single',
    duration: Number(row.duration) || 0,
    cover: row.cover || `https://i.ytimg.com/vi/${row.song_id}/hqdefault.jpg`,
    genre: row.genre || 'Music',
  };
}

function isUuid(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(str || '')
  );
}

export function formatSupabaseError(err, action = 'sync') {
  const code = err?.code || '';
  const message = err?.message || 'Unknown Supabase error';
  const hint = err?.hint || '';

  if (code === '42501') {
    return `[42501] Permission denied during ${action}: ${message}. Run the GRANT + RLS SQL from supabase/schema.sql in your Supabase SQL Editor.`;
  }
  if (code === '42P01' || code === 'PGRST205' || /does not exist|schema cache/i.test(message)) {
    return `[${code || 'SCHEMA'}] Missing table during ${action}: ${message}. Run supabase/schema.sql in your Supabase SQL Editor.`;
  }
  if (code === '42703') {
    return `[42703] Missing column during ${action}: ${message}. Re-run supabase/schema.sql in your Supabase SQL Editor.`;
  }

  return `${code ? `[${code}] ` : ''}${message}${hint ? ` (${hint})` : ''}`;
}

function throwIfError(error, action) {
  if (!error) return;
  const wrapped = new Error(formatSupabaseError(error, action));
  wrapped.code = error.code;
  wrapped.hint = error.hint;
  wrapped.raw = error;
  throw wrapped;
}

const LIBRARY_CACHE_TTL = 30 * 1000;
const libraryCache = new Map(); // userId => { data, expiry }

function invalidateLibraryCache(userId) {
  if (userId) libraryCache.delete(userId);
}

export function clearLibraryCache() {
  libraryCache.clear();
}

const TRACK_COLUMNS = 'song_id, title, artist, artist_id, album, duration, cover, genre';

export async function fetchUserLibrary(userId) {
  if (!supabase || !userId) {
    throw new Error('Supabase client is not initialized.');
  }

  const cached = libraryCache.get(userId);
  if (cached && Date.now() < cached.expiry) return cached.data;

  const [likedRes, playlistsRes, playlistSongsRes] = await Promise.all([
    supabase
      .from('liked_songs')
      .select(`${TRACK_COLUMNS}, created_at`)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('playlists')
      .select('id, name, description, accent, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(200),
    supabase
      .from('playlist_songs')
      .select(`playlist_id, ${TRACK_COLUMNS}, position, added_at`)
      .eq('user_id', userId)
      .order('position', { ascending: true })
      .order('added_at', { ascending: true })
      .limit(2000),
  ]);

  throwIfError(likedRes.error, 'loading liked_songs');
  throwIfError(playlistsRes.error, 'loading playlists');
  throwIfError(playlistSongsRes.error, 'loading playlist_songs');

  const tracks = {};
  const likedIds = [];

  for (const row of likedRes.data || []) {
    tracks[row.song_id] = rowToSong(row);
    likedIds.push(row.song_id);
  }

  const songsByPlaylist = new Map();
  for (const row of playlistSongsRes.data || []) {
    tracks[row.song_id] = {
      ...(tracks[row.song_id] || {}),
      ...rowToSong(row),
    };
    const arr = songsByPlaylist.get(row.playlist_id) || [];
    arr.push(row.song_id);
    songsByPlaylist.set(row.playlist_id, arr);
  }

  const playlists = (playlistsRes.data || []).map((pl) => ({
    id: pl.id,
    name: pl.name,
    description: pl.description || 'Custom user playlist',
    accent: pl.accent || '#1ED760',
    songIds: songsByPlaylist.get(pl.id) || [],
  }));

return rememberLibrary(userId, { likedIds, playlists, tracks });
}

function rememberLibrary(userId, library) {
  libraryCache.set(userId, { data: library, expiry: Date.now() + LIBRARY_CACHE_TTL });
  return library;
}

export async function addLikedSong(userId, song) {
  if (!supabase || !userId || !song?.id) {
    throw new Error('Cannot save liked song: missing user or song ID.');
  }
  const { error } = await supabase
    .from('liked_songs')
    .upsert(songToRow(userId, song), { onConflict: 'user_id,song_id' });
throwIfError(error, 'saving liked song');
  invalidateLibraryCache(userId);
}

export async function removeLikedSong(userId, songId) {
  if (!supabase || !userId || !songId) {
    throw new Error('Cannot remove liked song: missing user or song ID.');
  }
  const { error } = await supabase
    .from('liked_songs')
    .delete()
    .eq('user_id', userId)
    .eq('song_id', songId);
throwIfError(error, 'removing liked song');
  invalidateLibraryCache(userId);
}

export async function createCloudPlaylist(userId, playlist) {
  if (!supabase || !userId || !playlist?.name) {
    throw new Error('Cannot create playlist: missing user or playlist name.');
  }
  const payload = {
    user_id: userId,
    name: playlist.name,
    description: playlist.description || 'Custom user playlist',
    accent: playlist.accent || '#1ED760',
  };
  if (isUuid(playlist.id)) {
    payload.id = playlist.id;
  }

  const { data, error } = await supabase
    .from('playlists')
    .insert(payload)
    .select('id, name, description, accent')
    .single();
throwIfError(error, 'creating playlist');
  invalidateLibraryCache(userId);

  return {
    id: data.id,
    name: data.name,
    description: data.description || 'Custom user playlist',
    accent: data.accent || '#1ED760',
    songIds: [],
  };
}

export async function deleteCloudPlaylist(userId, playlistId) {
  if (!supabase || !userId || !playlistId) return;
  if (!isUuid(playlistId)) {
    throw new Error(`Invalid playlist ID (${playlistId}).`);
  }
  const { error } = await supabase
    .from('playlists')
    .delete()
    .eq('user_id', userId)
    .eq('id', playlistId);
throwIfError(error, 'deleting playlist');
  invalidateLibraryCache(userId);
}

export async function addSongToCloudPlaylist(userId, playlistId, song, position = 0) {
  if (!supabase || !userId || !playlistId || !song?.id) {
    throw new Error('Cannot add song to playlist: missing required IDs.');
  }
  if (!isUuid(playlistId)) {
    throw new Error(`Playlist is not synced to cloud yet (${playlistId}).`);
  }
  const orderIndex = Math.max(0, Number(position) || 0);
  const addedAt = new Date(Date.now() + orderIndex * 1000).toISOString();
  const { error } = await supabase
    .from('playlist_songs')
    .upsert(
      songToRow(userId, song, {
        playlist_id: playlistId,
        position: orderIndex,
        added_at: addedAt,
      }),
      { onConflict: 'playlist_id,song_id' }
    );
  throwIfError(error, 'adding song to playlist');
  invalidateLibraryCache(userId);
}

export async function updateCloudPlaylist(userId, playlistId, updates = {}) {
  if (!supabase || !userId || !playlistId) {
    throw new Error('Cannot update playlist: missing user or playlist ID.');
  }
  if (!isUuid(playlistId)) {
    throw new Error(`Invalid playlist ID (${playlistId}).`);
  }
  const payload = {};
  if (typeof updates.name === 'string') payload.name = updates.name;
  if (typeof updates.description === 'string') payload.description = updates.description;
  if (typeof updates.accent === 'string') payload.accent = updates.accent;
  if (Object.keys(payload).length === 0) return null;

  const { data, error } = await supabase
    .from('playlists')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', playlistId)
    .select('id, name, description, accent')
    .single();
  throwIfError(error, 'updating playlist');
  invalidateLibraryCache(userId);
  return data;
}

export async function reorderCloudPlaylistSongs(
  userId,
  playlistId,
  songIds,
  trackMap = {}
) {
  if (!supabase || !userId || !playlistId) {
    throw new Error('Cannot reorder playlist: missing user or playlist ID.');
  }
  if (!isUuid(playlistId)) {
    throw new Error(`Playlist is not synced to cloud yet (${playlistId}).`);
  }
  if (!Array.isArray(songIds)) {
    throw new Error('Cannot reorder playlist: expected a song ID list.');
  }

  const { data: existing, error: selectError } = await supabase
    .from('playlist_songs')
    .select(TRACK_COLUMNS)
    .eq('user_id', userId)
    .eq('playlist_id', playlistId);
  throwIfError(selectError, 'loading playlist songs');

  const metaById = new Map((existing || []).map((row) => [row.song_id, rowToSong(row)]));
  const ordered = songIds.map((id) => trackMap?.[id] || metaById.get(id) || { id });
  const seen = new Set();
  const uniqueOrdered = ordered.filter((song) => {
    if (!song?.id || seen.has(song.id)) return false;
    seen.add(song.id);
    return true;
  });

  const base = Date.now();
  const rows = uniqueOrdered.map((song, index) =>
    songToRow(userId, song, {
      playlist_id: playlistId,
      position: index,
      added_at: new Date(base + index * 1000).toISOString(),
    })
  );

  if (rows.length > 0) {
    const { error } = await supabase
      .from('playlist_songs')
      .upsert(rows, { onConflict: 'playlist_id,song_id' });
    throwIfError(error, 'reordering playlist songs');
  }

  const kept = new Set(uniqueOrdered.map((song) => song.id));
  const removed = (existing || []).filter((row) => !kept.has(row.song_id));
  if (removed.length > 0) {
    const { error } = await supabase
      .from('playlist_songs')
      .delete()
      .eq('user_id', userId)
      .eq('playlist_id', playlistId)
      .in('song_id', removed.map((row) => row.song_id));
    throwIfError(error, 'removing songs from playlist');
  }

  invalidateLibraryCache(userId);

  return uniqueOrdered.map((song) => song.id);
}

export async function removeSongFromCloudPlaylist(userId, playlistId, songId) {
  if (!supabase || !userId || !playlistId || !songId) return;
  if (!isUuid(playlistId)) {
    throw new Error(`Playlist is not synced to cloud yet (${playlistId}).`);
  }
  const { error } = await supabase
    .from('playlist_songs')
    .delete()
    .eq('user_id', userId)
    .eq('playlist_id', playlistId)
    .eq('song_id', songId);
throwIfError(error, 'removing song from playlist');
  invalidateLibraryCache(userId);
}

export function buildGuestMergePlan(
  userId,
  guestLikedIds,
  guestPlaylists,
  guestTrackMap,
  existingCloud
) {
  const existingLiked = new Set(existingCloud?.likedIds || []);
  const likedRows = (guestLikedIds || [])
    .filter((id) => !existingLiked.has(id) && guestTrackMap?.[id])
    .map((id) => songToRow(userId, guestTrackMap[id]));

  const existingNames = new Set(
    (existingCloud?.playlists || []).map((pl) => (pl.name || '').trim().toLowerCase())
  );

  const playlists = [];
  let sortOrder = 0;

  for (const pl of guestPlaylists || []) {
    const nameKey = (pl.name || '').trim().toLowerCase();
    const seen = new Set();
    const validSongs = (pl.songIds || [])
      .map((id) => guestTrackMap?.[id])
      .filter((song) => {
        if (!song?.id || seen.has(song.id)) return false;
        seen.add(song.id);
        return true;
      });

    const isDefaultEmpty = pl.id === 'pl-1' && validSongs.length === 0;
    if (isDefaultEmpty || existingNames.has(nameKey)) continue;

    playlists.push({
      name: pl.name,
      description: pl.description,
      accent: pl.accent,
      songs: validSongs,
      sortOrder: sortOrder++,
    });
  }

  return { likedRows, playlists };
}

/**
 * Merges guest localStorage liked songs & non-empty playlists into Supabase
 * when a guest signs in explicitly (not on page reloads).
 *
 * Playlist creation and song inserts are batched so a guest with N playlists
 * costs a fixed number of round trips instead of 2N sequential writes.
 */
export async function mergeGuestDataIntoCloud(
  userId,
  guestLikedIds,
  guestPlaylists,
  guestTrackMap
) {
  invalidateLibraryCache(userId);
  const cloud = await fetchUserLibrary(userId);
  const plan = buildGuestMergePlan(
    userId,
    guestLikedIds,
    guestPlaylists,
    guestTrackMap,
    cloud
  );

  if (plan.likedRows.length === 0 && plan.playlists.length === 0) return cloud;

  if (plan.likedRows.length > 0) {
    const { error } = await supabase
      .from('liked_songs')
      .upsert(plan.likedRows, { onConflict: 'user_id,song_id' });
    throwIfError(error, 'merging guest liked songs');
  }

  if (plan.playlists.length > 0) {
    const { data: created, error } = await supabase
      .from('playlists')
      .insert(
        plan.playlists.map((pl) => ({
          user_id: userId,
          name: pl.name,
          description: pl.description || 'Custom user playlist',
          accent: pl.accent || '#1ED760',
        }))
      )
      .select();
    throwIfError(error, 'merging guest playlists');

    const createdRows = created || [];
    if (createdRows.length !== plan.playlists.length) {
      throw new Error('Guest playlist merge returned an unexpected number of playlists.');
    }

    const base = Date.now();
    const songRows = [];
    createdRows.forEach((playlist, index) => {
      const source = plan.playlists[index];
      source.songs.forEach((song, songIndex) => {
        songRows.push(
          songToRow(userId, song, {
            playlist_id: playlist.id,
            position: songIndex,
            added_at: new Date(base + songIndex * 1000).toISOString(),
          })
        );
      });
    });

    if (songRows.length > 0) {
      const { error } = await supabase
        .from('playlist_songs')
        .upsert(songRows, { onConflict: 'playlist_id,song_id' });
      throwIfError(error, 'merging guest playlist songs');
    }
  }

  invalidateLibraryCache(userId);
  return fetchUserLibrary(userId);
}





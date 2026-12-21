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

export async function fetchUserLibrary(userId) {
  if (!supabase || !userId) {
    throw new Error('Supabase client is not initialized.');
  }

  const [likedRes, playlistsRes, playlistSongsRes] = await Promise.all([
    supabase
      .from('liked_songs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('playlists')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('playlist_songs')
      .select('*')
      .eq('user_id', userId)
      .order('added_at', { ascending: true }),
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

  return { likedIds, playlists, tracks };
}

export async function addLikedSong(userId, song) {
  if (!supabase || !userId || !song?.id) {
    throw new Error('Cannot save liked song: missing user or song ID.');
  }
  const { error } = await supabase
    .from('liked_songs')
    .upsert(songToRow(userId, song), { onConflict: 'user_id,song_id' });
  throwIfError(error, 'saving liked song');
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
    .select()
    .single();
  throwIfError(error, 'creating playlist');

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
}

export async function addSongToCloudPlaylist(userId, playlistId, song) {
  if (!supabase || !userId || !playlistId || !song?.id) {
    throw new Error('Cannot add song to playlist: missing required IDs.');
  }
  if (!isUuid(playlistId)) {
    throw new Error(`Playlist is not synced to cloud yet (${playlistId}).`);
  }
  const { error } = await supabase
    .from('playlist_songs')
    .upsert(songToRow(userId, song, { playlist_id: playlistId }), {
      onConflict: 'playlist_id,song_id',
    });
  throwIfError(error, 'adding song to playlist');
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
}

/**
 * Merges guest localStorage liked songs & non-empty playlists into Supabase
 * when a guest signs in explicitly (not on page reloads).
 */
export async function mergeGuestDataIntoCloud(
  userId,
  guestLikedIds,
  guestPlaylists,
  guestTrackMap
) {
  const cloud = await fetchUserLibrary(userId);
  const existingLiked = new Set(cloud.likedIds);

  const newLikedRows = (guestLikedIds || [])
    .filter((id) => !existingLiked.has(id) && guestTrackMap?.[id])
    .map((id) => songToRow(userId, guestTrackMap[id]));

  if (newLikedRows.length > 0) {
    const { error } = await supabase
      .from('liked_songs')
      .upsert(newLikedRows, { onConflict: 'user_id,song_id' });
    throwIfError(error, 'merging guest liked songs');
  }

  const existingNames = new Set(
    cloud.playlists.map((p) => p.name.trim().toLowerCase())
  );

  let mergedAnyPlaylist = false;
  for (const pl of guestPlaylists || []) {
    const nameKey = (pl.name || '').trim().toLowerCase();
    const validSongs = (pl.songIds || [])
      .map((id) => guestTrackMap?.[id])
      .filter(Boolean);

    const isDefaultEmpty = pl.id === 'pl-1' && validSongs.length === 0;
    if (isDefaultEmpty || existingNames.has(nameKey)) continue;

    const created = await createCloudPlaylist(userId, {
      name: pl.name,
      description: pl.description,
      accent: pl.accent,
    });
    if (created && validSongs.length > 0) {
      const rows = validSongs.map((s) =>
        songToRow(userId, s, { playlist_id: created.id })
      );
      const { error } = await supabase
        .from('playlist_songs')
        .upsert(rows, { onConflict: 'playlist_id,song_id' });
      throwIfError(error, 'merging guest playlist songs');
    }
    mergedAnyPlaylist = true;
  }

  if (newLikedRows.length > 0 || mergedAnyPlaylist) {
    return fetchUserLibrary(userId);
  }
  return cloud;
}





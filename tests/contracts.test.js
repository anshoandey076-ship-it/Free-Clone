import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (relative) => fs.readFileSync(path.resolve(relative), 'utf8');

describe('locked constraints and server contracts', () => {
  it('keeps existing localStorage keys unchanged', () => {
    const app = read('src/App.jsx');
    for (const key of [
      'catalyst_liked_songs_v2',
      'catalyst_playlists_v2',
      'catalyst_tracks_cache_v2',
      'catalyst_search_history_v1',
      'vibestream_recently_played_v1',
      'vibestream_followed_artists_v1',
      'vibestream_saved_episodes_v1',
      'vibestream_episode_progress_v1',
      'vibestream_prefs_v1',
    ]) {
      expect(app).toContain(key);
    }
  });

  it('preserves cloudSync public exports', () => {
    const cloud = read('src/lib/cloudSync.js');
    for (const fn of [
      'fetchUserLibrary',
      'mergeGuestDataIntoCloud',
      'addLikedSong',
      'removeLikedSong',
      'createCloudPlaylist',
      'deleteCloudPlaylist',
      'addSongToCloudPlaylist',
      'removeSongFromCloudPlaylist',
      'formatSupabaseError',
    ]) {
      expect(cloud).toContain(`export ${fn.startsWith('format') ? 'function' : 'async function'} ${fn}`);
    }
    expect(cloud).toContain('export async function mergeGuestDataIntoCloud');
  });

  it('serves audio without cache headers and metadata with read cache', () => {
    const music = read('server/musicApi.js');
    expect(music).not.toContain("Cache-Control', 'public, max-age=3600'");
    expect(music).toContain("'/api/audio-info'");
    expect(music).toContain("res.setHeader('Cache-Control', 'no-store')");
    expect(music).toContain("'/api/audio'");
    expect(music).toContain("res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')");
    expect(music).toContain('stale-while-revalidate=60');
  });

  it('sets immutable headers for hashed static assets and no-store for HTML', () => {
    const server = read('server/index.js');
    expect(server).toContain('max-age=31536000, immutable');
    expect(server).toContain('no-store, no-cache, must-revalidate');
  });

  it('keeps audio and audio-info out of the client cache with stale-while-revalidate for reads', () => {
    const api = read('src/lib/api.js');
    expect(api).toContain("isUncacheableUrl(url)");
    expect(api).toContain('/api/audio-info');
    expect(api).toContain('STALE_GRACE_MS');
    expect(api).toContain('cacheable: !bypassCache && !skipCache');
  });
});
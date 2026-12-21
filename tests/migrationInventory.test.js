import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const migrationPath = path.resolve(
  'supabase/migrations/20261222_add_playlist_sync_indexes.sql'
);
const migration = fs.readFileSync(migrationPath, 'utf8');

describe('additive playlist sync migration', () => {
  it('is re-runnable and additive only', () => {
    expect(migration).toContain('if not exists');
    expect(migration).not.toMatch(/\b(drop\s+table|drop\s+column|truncate|delete\s+from)\b/i);
    expect(migration).not.toMatch(/\balter\s+table\b.*\b(drop|rename)\b/i);
  });

  it('creates the confirmed lookup indexes', () => {
    for (const index of [
      'idx_playlist_songs_user_playlist_position',
      'idx_playlists_user_updated',
      'idx_playlist_songs_playlist_song',
    ]) {
      expect(migration).toContain(index);
    }
  });

  it('includes manual verify/analyze guidance', () => {
    expect(migration).toContain('explain analyze');
    expect(migration).toContain('analyze public.playlist_songs');
  });
});
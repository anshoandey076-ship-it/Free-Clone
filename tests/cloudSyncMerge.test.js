import { describe, it, expect } from 'vitest';
import { buildGuestMergePlan } from '../src/lib/cloudSync.js';

const tracks = {
  a: { id: 'a', title: 'A', artist: 'Artist A' },
  b: { id: 'b', title: 'B', artist: 'Artist B' },
  c: { id: 'c', title: 'C', artist: 'Artist C' },
};

const existingCloud = {
  likedIds: ['a'],
  playlists: [{ id: 'p1', name: 'Existing', songIds: [] }],
};

describe('buildGuestMergePlan', () => {
  it('skips already-liked songs and unknown tracks', () => {
    const plan = buildGuestMergePlan(
      'user-1',
      ['a', 'b', 'missing'],
      [],
      tracks,
      existingCloud
    );
    expect(plan.likedRows).toHaveLength(1);
    expect(plan.likedRows[0].song_id).toBe('b');
  });

  it('skips the default empty playlist and existing names', () => {
    const plan = buildGuestMergePlan(
      'user-1',
      [],
      [
        { id: 'pl-1', name: 'Default', songIds: [] },
        { id: 'pl-2', name: 'Existing', songIds: ['a'] },
        { id: 'pl-3', name: 'New Mix', songIds: ['a', 'b', 'missing'] },
      ],
      tracks,
      existingCloud
    );
    expect(plan.playlists).toHaveLength(1);
    expect(plan.playlists[0].name).toBe('New Mix');
    expect(plan.playlists[0].songs.map((song) => song.id)).toEqual(['a', 'b']);
  });

  it('preserves guest playlist order and song order', () => {
    const plan = buildGuestMergePlan(
      'user-1',
      [],
      [
        { id: 'x', name: 'First', songIds: ['c', 'a'] },
        { id: 'y', name: 'Second', songIds: ['b'] },
      ],
      tracks,
      { likedIds: [], playlists: [] }
    );
    expect(plan.playlists.map((pl) => pl.name)).toEqual(['First', 'Second']);
    expect(plan.playlists[0].songs.map((song) => song.id)).toEqual(['c', 'a']);
    expect(plan.playlists[0].sortOrder).toBe(0);
    expect(plan.playlists[1].sortOrder).toBe(1);
  });

  it('deduplicates repeated songs within one playlist', () => {
    const plan = buildGuestMergePlan(
      'user-1',
      [],
      [{ id: 'x', name: 'Dupes', songIds: ['a', 'b', 'a'] }],
      tracks,
      { likedIds: [], playlists: [] }
    );
    expect(plan.playlists[0].songs.map((song) => song.id)).toEqual(['a', 'b']);
  });

  it('returns an empty plan when nothing new exists', () => {
    const plan = buildGuestMergePlan(
      'user-1',
      ['a'],
      [{ id: 'pl-1', name: 'Default', songIds: [] }],
      tracks,
      existingCloud
    );
    expect(plan.likedRows).toHaveLength(0);
    expect(plan.playlists).toHaveLength(0);
  });
});
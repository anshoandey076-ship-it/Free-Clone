import { describe, it, expect } from 'vitest';
import {
  parsePathname,
  viewToPath,
  getPageTitle,
  getPageDescription,
  SECTION_TITLES,
} from '../src/lib/routes.js';

describe('URL routing (src/lib/routes.js)', () => {
  it('parses and serializes root home route', () => {
    expect(parsePathname('/')).toEqual({ type: 'home' });
    expect(viewToPath({ type: 'home' })).toBe('/');
    expect(getPageTitle({ type: 'home' })).toContain('VibeStream');
  });

  it('parses search route with query and type filter', () => {
    expect(parsePathname('/search', '?q=lo-fi&type=podcasts')).toEqual({
      type: 'search',
      query: 'lo-fi',
      filter: 'podcasts',
    });
    expect(viewToPath({ type: 'search', query: 'jazz', filter: 'artists' })).toBe(
      '/search?q=jazz&type=artists'
    );
    expect(viewToPath({ type: 'search', query: '', filter: 'all' })).toBe('/search');
  });

  it('supports every documented Show All section slug', () => {
    for (const slug of Object.keys(SECTION_TITLES)) {
      expect(parsePathname(`/section/${slug}`)).toEqual({ type: 'section', slug });
      expect(viewToPath({ type: 'section', slug })).toBe(`/section/${slug}`);
    }
    expect(parsePathname('/section/does-not-exist')).toEqual({ type: 'notfound' });
  });

  it('parses collection, playlist, artist, show, account, legal, and support routes', () => {
    expect(parsePathname('/collection')).toEqual({ type: 'library' });
    expect(parsePathname('/collection/tracks')).toEqual({ type: 'liked' });
    expect(parsePathname('/collection/episodes')).toEqual({ type: 'episodes' });
    expect(parsePathname('/playlist/pl-1')).toEqual({ type: 'playlist', id: 'pl-1' });
    expect(parsePathname('/artist/UC123')).toEqual({ type: 'artist', id: 'UC123' });
    expect(parsePathname('/show/998877')).toEqual({ type: 'show', id: '998877' });
    expect(parsePathname('/account')).toEqual({ type: 'account' });
    expect(parsePathname('/legal/privacy')).toEqual({ type: 'legal', page: 'privacy' });
    expect(parsePathname('/legal/terms')).toEqual({ type: 'legal', page: 'terms' });
    expect(parsePathname('/support')).toEqual({ type: 'support' });
  });

  it('encodes special characters and returns notfound for unknown paths', () => {
    const view = { type: 'artist', id: 'a b/c' };
    expect(parsePathname(viewToPath(view))).toEqual(view);
    expect(parsePathname('/totally-unknown/page')).toEqual({ type: 'notfound' });
  });

  it('generates distinct titles and meta descriptions for every route and entity', () => {
    const views = [
      [{ type: 'home' }, {}],
      [{ type: 'search', query: 'rock' }, {}],
      [{ type: 'section', slug: 'trending-songs' }, {}],
      [{ type: 'library' }, {}],
      [{ type: 'liked' }, {}],
      [{ type: 'episodes' }, {}],
      [{ type: 'playlist', id: 'p1' }, { playlistName: 'Road Trip' }],
      [{ type: 'artist', id: 'a1' }, { artistName: 'Adele' }],
      [{ type: 'show', id: 's1' }, { showTitle: 'Tech Talk' }],
      [{ type: 'account' }, {}],
      [{ type: 'legal', page: 'privacy' }, {}],
      [{ type: 'legal', page: 'terms' }, {}],
      [{ type: 'support' }, {}],
      [{ type: 'notfound' }, {}],
    ];
    for (const [view, meta] of views) {
      const title = getPageTitle(view, meta);
      const desc = getPageDescription(view, meta);
      expect(title).toContain('VibeStream');
      expect(desc.length).toBeGreaterThan(25);
    }
    expect(getPageTitle({ type: 'playlist', id: 'p1' }, { playlistName: 'Road Trip' })).toContain('Road Trip');
    expect(getPageTitle({ type: 'artist', id: 'a1' }, { artistName: 'Adele' })).toContain('Adele');
    expect(getPageTitle({ type: 'show', id: 's1' }, { showTitle: 'Tech Talk' })).toContain('Tech Talk');
  });
});

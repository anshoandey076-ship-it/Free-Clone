import { describe, it, expect } from 'vitest';
import { parseLrc, cleanTrackTitle } from '../src/lib/lyrics.js';

describe('lyrics parser and title cleaner', () => {
  it('strips featured artist and video tags cleanly', () => {
    expect(cleanTrackTitle('Starboy (feat. Daft Punk) [Official Video]')).toBe('Starboy');
    expect(cleanTrackTitle('Blinding Lights (Official Audio)')).toBe('Blinding Lights');
  });

  it('parses and sorts LRC timestamps accurately', () => {
    const lrc = '[00:12.50]Line two\n[00:04.00][00:20.00]Repeated line';
    const parsed = parseLrc(lrc);
    expect(parsed).toEqual([
      { time: 4, text: 'Repeated line' },
      { time: 12.5, text: 'Line two' },
      { time: 20, text: 'Repeated line' },
    ]);
  });
});

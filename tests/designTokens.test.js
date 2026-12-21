import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { formatTime, INITIAL_PLAYLISTS } from '../src/data/musicData.js';

const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');

describe('spotify.com-DESIGN.md token parity', () => {
  const requiredColors = [
    ['--color-primary', '#1ED760'],
    ['--color-primary-contrast', '#000000'],
    ['--color-secondary', '#FFFFFF'],
    ['--color-tertiary', '#7C7C7C'],
    ['--color-neutral', '#121212'],
    ['--color-surface', '#1C1C1C'],
    ['--color-surface-elevated', '#242424'],
    ['--color-on-surface', '#FFFFFF'],
    ['--color-on-surface-muted', '#B3B3B3'],
    ['--color-border-subtle', '#7C7C7C'],
    ['--color-error', '#FF4D4D'],
  ];

  it('defines all 11 color tokens from DESIGN.md', () => {
    for (const [token, value] of requiredColors) {
      expect(css.toLowerCase()).toContain(`${token}: ${value.toLowerCase()}`);
    }
  });

  it('defines all 6 radius tokens and 8 spacing tokens', () => {
    for (const entry of [
      '--radius-none: 0px',
      '--radius-sm: 4px',
      '--radius-md: 8px',
      '--radius-lg: 12px',
      '--radius-xl: 16px',
      '--radius-full: 9999px',
      '--space-xs: 2px',
      '--space-sm: 8px',
      '--space-md: 12px',
      '--space-lg: 16px',
      '--space-xl: 24px',
      '--space-gutter: 32px',
      '--space-section: 48px',
      '--space-page: 64px',
    ]) {
      expect(css).toContain(entry);
    }
  });
});

describe('formatTime & seed playlists', () => {
  it('formats durations cleanly and guards invalid input', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(360)).toBe('6:00');
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(NaN)).toBe('0:00');
  });

  it('ships valid initial playlist shape', () => {
    expect(INITIAL_PLAYLISTS.length).toBeGreaterThan(0);
    expect(INITIAL_PLAYLISTS[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      accent: '#1ED760',
      songIds: expect.any(Array),
    });
  });
});

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('VibeStream reliability & infrastructure fixes', () => {
  it('allows ephemeral loopback proxy ports in Tauri WebView2 CSP (prevents mediaCode=4)', () => {
    const conf = JSON.parse(
      fs.readFileSync(path.resolve('src-tauri/tauri.conf.json'), 'utf8')
    );
    const csp = conf?.app?.security?.csp || '';
    expect(csp).toContain('media-src');
    expect(csp).toMatch(/media-src[^;]*http:\/\/127\.0\.0\.1:\*/);
    expect(csp).toMatch(/connect-src[^;]*http:\/\/127\.0\.0\.1:\*/);
  });

  it('includes PlaylistSuggestPopover.jsx in the repository', () => {
    expect(
      fs.existsSync(path.resolve('src/components/PlaylistSuggestPopover.jsx'))
    ).toBe(true);
  });

  it('provides an additive, anon-safe Supabase keepalive migration', () => {
    const sql = fs.readFileSync(
      path.resolve('supabase/migrations/20261230_add_keepalive.sql'),
      'utf8'
    );
    expect(sql).toContain('create table if not exists public.keepalive');
    expect(sql).toContain('enable row level security');
    expect(sql).toContain('grant select on table public.keepalive to anon, authenticated');
    expect(sql).toContain('for select to anon, authenticated');
    expect(sql).toContain('public.keepalive_ping()');
  });

  it('configures GitHub Actions keep-alive workflow for Render and Supabase', () => {
    const wf = fs.readFileSync(
      path.resolve('.github/workflows/keep-alive.yml'),
      'utf8'
    );
    expect(wf).toContain("cron: '*/10 * * * *'");
    expect(wf).toContain('/health');
    expect(wf).toContain('/rest/v1/keepalive?select=id&limit=1');
    expect(wf).toContain('VITE_SUPABASE_PUBLISHABLE_KEY');
  });

  it('configures multi-tier audio fallback and extended search caching on the server', () => {
    const musicApi = fs.readFileSync(path.resolve('server/musicApi.js'), 'utf8');
    expect(musicApi).toContain('pipedAudioFallback');
    expect(musicApi).toContain("'/api/search': 30 * 60 * 1000");
    expect(musicApi).toContain('LRU_MAX = 500');
  });
});

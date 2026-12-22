import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  apiRequest,
  clearApiCache,
  COLD_START_TIMEOUT_MS,
  fallbackAudioUrl,
  fetchAudioInfo,
} from '../src/lib/api.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe('direct-URL-first audio playback and cold-start retries', () => {
  beforeEach(() => {
    clearApiCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearApiCache();
  });

  it('uses a 25s cold-start timeout constant', () => {
    expect(COLD_START_TIMEOUT_MS).toBe(25000);
  });

  it('retries /api/home once when retries: 1 is set', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('network down'))
      .mockResolvedValueOnce(jsonResponse({ trendingSongs: [{ id: 'abc' }] }));
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiRequest('/api/home', {
      timeoutMs: COLD_START_TIMEOUT_MS,
      retries: 1,
      retryDelayMs: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data).toEqual({ trendingSongs: [{ id: 'abc' }] });
  });

  it('retries /api/audio-info once on transient failure and returns direct streamUrl', async () => {
    const directUrl = 'https://rr1---sn-example.googlevideo.com/videoplayback?id=123';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'booting' }, 503))
      .mockResolvedValueOnce(
        jsonResponse({ id: 'song1', duration: 180, mimeType: 'audio/mp4', streamUrl: directUrl, direct: true })
      );
    vi.stubGlobal('fetch', fetchMock);

    const info = await fetchAudioInfo('song1', { retryDelayMs: 0 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(info.streamUrl).toBe(directUrl);
    expect(info.direct).toBe(true);
    expect(fallbackAudioUrl('song1')).toContain('/api/audio?id=song1');
  });

  it('does not retry /api/audio-info on 4xx client errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'Missing video id' }, 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchAudioInfo('bad', { retryDelayMs: 0 })).rejects.toThrow('Unable to load audio: Missing video id');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('configures server /api/audio-info to return candidate.url with a 15-30 min TTL cache', () => {
    const musicApi = fs.readFileSync(path.resolve('server/musicApi.js'), 'utf8');
    expect(musicApi).toContain('streamUrl: candidate.url');
    expect(musicApi).toMatch(/STREAM_CANDIDATE_TTL_MS\s*=\s*(1[5-9]|2[0-9]|30)\s*\*\s*60\s*\*\s*1000/);
  });
});

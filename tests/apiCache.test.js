import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { apiRequest, clearApiCache, getApiCacheSize } from '../src/lib/api.js';

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('api cache and dedup', () => {
  beforeEach(() => {
    clearApiCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearApiCache();
  });

  it('deduplicates concurrent identical GET requests', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return jsonResponse({ ok: true });
    }));

    const [first, second] = await Promise.all([
      apiRequest('/api/home'),
      apiRequest('/api/home'),
    ]);

    expect(calls).toBe(1);
    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
  });

  it('serves fresh cache without refetching', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ value: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/api/home');
    await apiRequest('/api/home');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getApiCacheSize()).toBe(1);
  });

  it('serves stale cache while revalidating after expiry', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ value: 'old' }))
      .mockResolvedValueOnce(jsonResponse({ value: 'new' }));
    vi.stubGlobal('fetch', fetchMock);

    const first = await apiRequest('/api/home', { ttl: 50 });
    expect(first).toEqual({ value: 'old' });

    await new Promise((resolve) => setTimeout(resolve, 90));
    const stale = await apiRequest('/api/home');
    expect(stale).toEqual({ value: 'old' });

    // Wait briefly for the background revalidation to finish
    await new Promise((resolve) => setTimeout(resolve, 20));
    const fresh = await apiRequest('/api/home');
    expect(fresh).toEqual({ value: 'new' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache failed responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'no' }, 500))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/api/home')).rejects.toThrow('API 500');
    await apiRequest('/api/home');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getApiCacheSize()).toBe(1);
  });

  it('does not cache or dedupe audio and audio-info requests', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/api/audio', { ttl: 600000 });
    await apiRequest('/api/audio', { ttl: 600000 });
    await apiRequest('/api/audio-info', { ttl: 600000 });
    await apiRequest('/api/audio-info', { ttl: 600000 });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getApiCacheSize()).toBe(0);
  });

  it('honors skipCache for a single request', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/api/home');
    await apiRequest('/api/home', { skipCache: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

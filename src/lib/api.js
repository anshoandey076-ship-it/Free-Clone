// Resolves backend API base URL cleanly across all targets:
// - Uses VITE_API_BASE_URL when explicitly set in .env or CI
// - Falls back to http://127.0.0.1:3002 when running locally in Tauri if VITE_API_BASE_URL isn't forced
// - Falls back to https://catalyst-audio-api.onrender.com in Capacitor Android builds
// - Uses relative `/api/...` during local Vite dev (`npm run dev`)

const DEFAULT_LOCAL_API = 'http://127.0.0.1:3002';
// Must match the deployed Render service (see render.yaml + CI workflow env).
const DEFAULT_HOSTED_API = 'https://catalyst-audio-api.onrender.com';

function detectDefaultBase() {
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (envBase) return envBase.replace(/\/+$/, '');

  if (typeof window !== 'undefined') {
    const isTauri =
      Boolean(window.__TAURI_INTERNALS__) ||
      window.location.protocol === 'tauri:' ||
      window.location.hostname === 'tauri.localhost';
    const isCapacitor =
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.location.protocol === 'capacitor:';

    if (isCapacitor) {
      return DEFAULT_HOSTED_API;
    }
    if (isTauri) {
      // Tauri dev runs in the browser at http://localhost:3001 (Vite serves
      // /api via middleware). A packaged .exe loads from tauri://localhost,
      // where no local server is guaranteed — use the hosted API there.
      const isWebOrigin =
        (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
      return isWebOrigin ? '' : DEFAULT_HOSTED_API;
    }
  }

  return '';
}

function getNativeNewPipe() {
  if (typeof window === 'undefined') return null;
  const cap = window.Capacitor;
  if (!cap?.isNativePlatform?.()) return null;

  const plugin = cap.Plugins?.NewPipe;
  if (plugin && typeof plugin.getAudioUrl === 'function') {
    return (videoId) => plugin.getAudioUrl({ videoId });
  }
  if (typeof cap.nativePromise === 'function') {
    return (videoId) => cap.nativePromise('NewPipe', 'getAudioUrl', { videoId });
  }
  return null;
}

function getNativeTauriAudio() {
  if (typeof window === 'undefined') return null;
  const invoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
  if (typeof invoke !== 'function') return null;
  return (videoId) => invoke('get_audio_url', { videoId });
}

function getNativeAudioExtractor() {
  const newPipe = getNativeNewPipe();
  if (newPipe) {
    return { source: 'newpipe', getAudioUrl: newPipe };
  }
  const tauriAudio = getNativeTauriAudio();
  if (tauriAudio) {
    return { source: 'yt-dlp', getAudioUrl: tauriAudio };
  }
  return null;
}

const nativeInFlight = new Map(); // songId => Promise

function callNativeAudioExtractor(extractor, songId) {
  const existing = nativeInFlight.get(songId);
  if (existing) return existing;
  const promise = Promise.resolve()
    .then(() => extractor.getAudioUrl(songId))
    .finally(() => {
      if (nativeInFlight.get(songId) === promise) {
        nativeInFlight.delete(songId);
      }
    });
  nativeInFlight.set(songId, promise);
  return promise;
}

/**
 * Best-effort eviction of a cached native audio URL (e.g. after WebView2
 * rejects a googlevideo.com URL with mediaCode=4) so Retry fetches a fresh one.
 */
export function invalidateNativeAudioUrl(songId) {
  if (!songId || typeof window === 'undefined') return;
  const invoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
  if (typeof invoke !== 'function') return;
  try {
    Promise.resolve(invoke('invalidate_audio_url', { videoId: songId })).catch(() => {});
  } catch {
    // ignore
  }
}

/**
 * Silently warm the native audio URL cache (e.g. next track in queue) so
 * transitions don't block on a cold yt-dlp subprocess.
 */
export function prefetchAudioInfo(songId) {
  if (!songId) return;
  const nativeExtractor = getNativeAudioExtractor();
  if (!nativeExtractor) return;
  callNativeAudioExtractor(nativeExtractor, songId).catch(() => {});
}

export const API_BASE = detectDefaultBase();
export const COLD_START_TIMEOUT_MS = 25000;

function isRetryableError(err, callerSignal) {
  if (callerSignal?.aborted) return false;
  if (err?.status >= 400 && err?.status < 500) return false;
  return true;
}

/** Fetch with an AbortSignal.timeout(ms); composes with a caller signal. */
export function fetchWithTimeout(input, opts = {}, timeoutMs = 8000) {
  const { signal, ...rest } = opts;
  const timeoutSignal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined;
  const combined =
    signal && timeoutSignal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal || signal;
  return fetch(input, { ...rest, ...(combined ? { signal: combined } : {}) });
}

/**
 * Silent, non-blocking warm-up ping so a sleeping Render instance starts
 * booting at app launch instead of on the first user action. Fire-and-forget:
 * failures (offline, still booting) are intentionally swallowed.
 */
let warmUpStarted = false;
export function warmUpApi() {
  if (warmUpStarted) return;
  warmUpStarted = true;
  try {
    fetchWithTimeout(`${API_BASE}/health`, { keepalive: true }, 8000).catch(() => {});
  } catch {
    // never block or break startup
  }
}

export function apiUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

/* ===== In-memory + persistent search response cache + in-flight request dedup =====

Cache TTL defaults (ms):
- search / trending: 300s fresh, +600s stale-while-revalidate grace
- static shelves / metadata: 300s

Set `opts.ttl` (ms) to override per-request. Pass `opts.skipCache = true` to
bypass the cache for a single request. Pass `opts.skipDedup = true` to allow
concurrent duplicate fetches.
*/

const CACHE_TTL_SEARCH = 15 * 60 * 1000;
const CACHE_TTL_STATIC = 10 * 60 * 1000;
const STALE_GRACE_MS = 60 * 60 * 1000;
const SEARCH_STORAGE_KEY = 'vibestream_search_cache_v1';
const MAX_PERSISTED_SEARCHES = 60;

const cache = new Map(); // key => { data, expiry }
const inFlight = new Map(); // key => Promise

function normalizeSearchQuery(rawQuery) {
  return String(rawQuery || '').trim().toLowerCase();
}

function searchCacheKeyForQuery(rawQuery) {
  const norm = normalizeSearchQuery(rawQuery);
  return cacheKey('GET', apiUrl(`/api/search?q=${encodeURIComponent(norm)}`));
}

function loadPersistedSearches() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(SEARCH_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    const now = Date.now();
    for (const item of entries) {
      if (!item || typeof item.key !== 'string' || !item.data) continue;
      if (typeof item.expiry !== 'number' || now >= item.expiry + STALE_GRACE_MS) continue;
      cache.set(item.key, { data: item.data, expiry: item.expiry });
    }
  } catch {
    // ignore storage read errors
  }
}

function persistSearchEntry(key, data, expiry) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(SEARCH_STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(existing) ? existing.filter((e) => e?.key !== key) : [];
    list.unshift({ key, data, expiry });
    const trimmed = list.slice(0, MAX_PERSISTED_SEARCHES);
    window.localStorage.setItem(SEARCH_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota / storage errors
  }
}

loadPersistedSearches();

function defaultTtlFor(url) {
  const lower = url.toLowerCase();
  if (
    lower.includes('/search') ||
    lower.includes('/trending') ||
    lower.includes('/recommend')
  ) {
    return CACHE_TTL_SEARCH;
  }
  return CACHE_TTL_STATIC;
}

function isSearchUrl(url) {
  return url.toLowerCase().includes('/api/search?');
}

function normalizeUrlForCacheKey(url) {
  if (!isSearchUrl(url)) return url;
  try {
    const parsed = new URL(url, 'http://localhost');
    const q = parsed.searchParams.get('q');
    if (q !== null) {
      parsed.searchParams.set('q', normalizeSearchQuery(q));
      if (/^https?:\/\//i.test(url)) return parsed.toString();
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // fall through
  }
  return url;
}

function cacheKey(method, url, body) {
  return `${method.toUpperCase()}|${normalizeUrlForCacheKey(url)}|${body ? JSON.stringify(body) : ''}`;
}

function isExpired(entry) {
  return Date.now() >= entry.expiry;
}

function isUncacheableUrl(url) {
  const lower = url.toLowerCase();
  return lower.includes('/api/audio') || lower.includes('/api/audio-info');
}

/**
 * Synchronously inspect the search cache (fresh or stale-grace) for a query.
 * Returns `{ data, stale }` or `null` on cache miss.
 */
export function getCachedSearch(rawQuery) {
  const norm = normalizeSearchQuery(rawQuery);
  if (!norm) return null;
  const key = searchCacheKeyForQuery(norm);
  const entry = cache.get(key);
  if (!entry) return null;
  const now = Date.now();
  if (now >= entry.expiry + STALE_GRACE_MS) {
    cache.delete(key);
    return null;
  }
  return {
    data: entry.data,
    stale: now >= entry.expiry,
  };
}

function buildRequest({ key, url, method, body, opts, init, ttl, cacheable = true }) {
  const effectiveTimeout = opts.timeoutMs !== undefined ? opts.timeoutMs : 8000;
  const maxRetries = Math.max(0, Number(opts.retries || 0));
  const retryDelayMs = opts.retryDelayMs !== undefined ? opts.retryDelayMs : 300;
  const promise = (async () => {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res =
          effectiveTimeout > 0
            ? await fetchWithTimeout(url, { ...init, signal: opts.signal }, effectiveTimeout)
            : await fetch(url, {
                ...init,
                ...(opts.signal !== undefined ? { signal: opts.signal } : {}),
              });
        if (!res.ok) {
          const err = new Error(`API ${res.status} for ${url}`);
          err.status = res.status;
          throw err;
        }
        const data = await res.json();

        if (method === 'GET' && cacheable && ttl > 0) {
          const expiry = Date.now() + ttl;
          cache.set(key, { data, expiry });
          if (isSearchUrl(url)) {
            persistSearchEntry(key, data, expiry);
          }
        }
        return data;
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries && isRetryableError(err, opts.signal)) {
          if (retryDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
          }
          continue;
        }
        throw lastError;
      }
    }
    throw lastError;
  })();

  promise
    .finally(() => {
      if (!opts.skipDedup && inFlight.get(key) === promise) {
        inFlight.delete(key);
      }
    })
    .catch(() => {});

  if (!opts.skipDedup) {
    inFlight.set(key, promise);
  }

  return promise;
}

export function clearApiCache() {
  cache.clear();
  inFlight.clear();
  try {
    window.localStorage?.removeItem(SEARCH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getApiCacheSize() {
  return cache.size;
}

export async function apiRequest(input, opts = {}) {
  const url = apiUrl(input);
  const method = (opts.method || 'GET').toUpperCase();
  const body = opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
  const key = cacheKey(method, url, body);

  const skipCache = opts.skipCache === true;
  const skipDedup = opts.skipDedup === true;
  const bypassCache = method === 'GET' && isUncacheableUrl(url);
  const ttl = opts.ttl !== undefined ? opts.ttl : defaultTtlFor(url);

  const headers = { 'Content-Type': 'application/json', ...opts.headers };
  const init = {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
  };

  if (method === 'GET' && !bypassCache && !skipCache) {
    const cached = cache.get(key);
    if (cached && !isExpired(cached)) {
      return cached.data;
    }
    if (cached && Date.now() < cached.expiry + STALE_GRACE_MS) {
      if (!skipDedup && inFlight.has(key)) {
        // A revalidation is already running. Hand back its promise so a
        // subsequent caller gets the fresh value as soon as it lands, rather
        // than the stale snapshot. Fall back to stale data if it fails.
        const pending = inFlight.get(key);
        if (typeof opts.onFresh === 'function') {
          pending.then((fresh) => opts.onFresh(fresh)).catch(() => {});
        }
        return pending.then((fresh) => fresh).catch(() => cached.data);
      }
      if (!skipDedup) {
        const bgPromise = buildRequest({
          key,
          url,
          method,
          body,
          opts: { ...opts, signal: undefined, skipDedup: false },
          init,
          ttl,
          cacheable: true,
        });
        if (typeof opts.onFresh === 'function') {
          bgPromise.then((fresh) => opts.onFresh(fresh)).catch(() => {});
        }
      }
      return cached.data;
    }
  }

  if (!bypassCache && !skipDedup && inFlight.has(key)) {
    return inFlight.get(key);
  }

  return buildRequest({
    key,
    url,
    method,
    body,
    opts: { ...opts, skipDedup: bypassCache },
    init,
    ttl,
    cacheable: !bypassCache && !skipCache,
  });
}

export function fallbackAudioUrl(songId) {
  return apiUrl(`/api/audio?id=${encodeURIComponent(songId)}`);
}

/**
 * Fetch resolved audio stream metadata:
 * - On native Android (Capacitor), extracts on-device via NewPipePlugin.
 * - On native Windows (Tauri), extracts locally via bundled yt-dlp.exe + Deno.
 * - On web, falls back to /api/audio-info with a 25s timeout and 1 retry.
 */
export async function fetchAudioInfo(
  songId,
  { signal, timeoutMs = COLD_START_TIMEOUT_MS, retries = 1, retryDelayMs = 300 } = {}
) {
  const nativeExtractor = getNativeAudioExtractor();
  if (nativeExtractor) {
    if (signal?.aborted) {
      const abortErr = new Error('Audio request aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    const data = await callNativeAudioExtractor(nativeExtractor, songId);
    if (!data?.url) {
      throw new Error(`${nativeExtractor.source} did not return a valid audio URL.`);
    }
    return {
      streamUrl: data.url,
      bitrate: Number(data.bitrate) || 0,
      mimeType: data.mimeType || 'audio/mp4',
      duration: Number(data.duration) || 0,
      source: nativeExtractor.source,
    };
  }

  const url = apiUrl(`/api/audio-info?id=${encodeURIComponent(songId)}`);
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res =
        timeoutMs > 0
          ? await fetchWithTimeout(url, { signal }, timeoutMs)
          : await fetch(url, signal !== undefined ? { signal } : {});
      if (!res.ok) {
        let reason = `HTTP ${res.status}`;
        try {
          const errBody = await res.json();
          if (errBody?.error) reason = errBody.error;
        } catch {
          const txt = await res.text().catch(() => '');
          if (txt) reason = txt.slice(0, 180);
        }
        const err = new Error(`Unable to load audio: ${reason}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries && isRetryableError(err, signal)) {
        if (retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

export { API_BASE as API_BASE_URL };

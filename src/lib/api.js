// Resolves backend API base URL cleanly across all targets:
// - Uses VITE_API_BASE_URL when explicitly set in .env or CI
// - Falls back to http://127.0.0.1:3002 when running locally in Tauri if VITE_API_BASE_URL isn't forced
// - Falls back to https://vibestream-audio-api.onrender.com in Capacitor Android builds
// - Uses relative `/api/...` during local Vite dev (`npm run dev`)

const DEFAULT_LOCAL_API = 'http://127.0.0.1:3002';
const DEFAULT_HOSTED_API = 'https://vibestream-audio-api.onrender.com';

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

    if (isTauri) {
      return DEFAULT_LOCAL_API;
    }
    if (isCapacitor) {
      return DEFAULT_HOSTED_API;
    }
  }

  return '';
}

export const API_BASE = detectDefaultBase();

export function apiUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

/* ===== In-memory response cache + in-flight request dedup =====

Cache TTL defaults (ms):
- search / trending: 60s  (frequently changing, short-lived freshness)
- static shelves / metadata: 300s

Set `opts.ttl` (ms) to override per-request. Pass `opts.skipCache = true` to
bypass the cache for a single request. Pass `opts.skipDedup = true` to allow
concurrent duplicate fetches.
*/

const CACHE_TTL_SEARCH = 60 * 1000;
const CACHE_TTL_STATIC = 300 * 1000;

const cache = new Map(); // key => { data, expiry }
const inFlight = new Map(); // key => Promise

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

function cacheKey(method, url, body) {
  return `${method.toUpperCase()}|${url}|${body ? JSON.stringify(body) : ''}`;
}

function isExpired(entry) {
  return Date.now() >= entry.expiry;
}

export function clearApiCache() {
  cache.clear();
  inFlight.clear();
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
  const ttl = opts.ttl !== undefined ? opts.ttl : defaultTtlFor(url);

  // Return cached (non-expired) response for GET requests.
  if (method === 'GET' && !skipCache) {
    const cached = cache.get(key);
    if (cached && !isExpired(cached)) {
      return cached.data;
    }
  }

  // In-flight dedup: return the existing promise for identical in-flight requests.
  if (!skipDedup && inFlight.has(key)) {
    return inFlight.get(key);
  }

  const headers = { 'Content-Type': 'application/json', ...opts.headers };
  const init = {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
    ...(opts.signal !== undefined ? { signal: opts.signal } : {}),
  };

  const promise = (async () => {
    const res = await fetch(url, init);
    if (!res.ok) {
      const err = new Error(`API ${res.status} for ${url}`);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();

    // Populate cache for successful GET responses.
    if (method === 'GET' && !skipCache && ttl > 0) {
      cache.set(key, { data, expiry: Date.now() + ttl });
    }
    return data;
  })();

  // Clean up in-flight entry when settled so subsequent calls re-fetch.
  promise.finally(() => {
    if (!skipDedup && inFlight.get(key) === promise) {
      inFlight.delete(key);
    }
  });

  if (!skipDedup) {
    inFlight.set(key, promise);
  }

  return promise;
}

export { API_BASE as API_BASE_URL };

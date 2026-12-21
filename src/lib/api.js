// Resolves backend API base URL cleanly across all targets:
// - Uses VITE_API_BASE_URL when explicitly set in .env or CI
// - Falls back to http://127.0.0.1:3002 when running locally in Tauri if VITE_API_BASE_URL isn't forced
// - Falls back to https://vibestream-audio-api.onrender.com in Capacitor Android builds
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

export const API_BASE = detectDefaultBase();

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
  };

  const promise = (async () => {
    // Default 8s timeout for API calls unless caller opts out with timeoutMs: 0.
    // Search uses raw fetch in App.jsx and is intentionally not affected.
    const effectiveTimeout = opts.timeoutMs !== undefined ? opts.timeoutMs : 8000;
    const urlForFetch = url;
    const res =
      effectiveTimeout > 0
        ? await fetchWithTimeout(urlForFetch, { ...init, signal: opts.signal }, effectiveTimeout)
        : await fetch(urlForFetch, {
            ...init,
            ...(opts.signal !== undefined ? { signal: opts.signal } : {}),
          });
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

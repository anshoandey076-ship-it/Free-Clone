const LYRICS_STORAGE_KEY = 'vibestream_lyrics_cache_v1';
const LYRICS_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHED_LYRICS = 40;

const memoryCache = new Map();
const inFlight = new Map();

export function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(regex)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(regex, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const msRaw = m[3] || '0';
      const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10);
      lines.push({ time: mins * 60 + secs + ms / 1000, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

export function cleanTrackTitle(title = '') {
  return String(title)
    .replace(/\(feat\..*?\)/gi, '')
    .replace(/\[.*?\]/g, '')
    .replace(/\(Official.*?\)/gi, '')
    .replace(/\(Lyric.*?\)/gi, '')
    .trim();
}

function cacheKeyForSong(song) {
  const title = cleanTrackTitle(song?.title || '').toLowerCase();
  const artist = String(song?.artist || '').split(',')[0].trim().toLowerCase();
  return song?.id ? `${song.id}|${title}|${artist}` : `${title}|${artist}`;
}

function loadStoredLyrics() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(LYRICS_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    const now = Date.now();
    for (const item of entries) {
      if (item?.key && item.value && item.expiry > now) {
        memoryCache.set(item.key, { value: item.value, expiry: item.expiry });
      }
    }
  } catch {
    // ignore storage errors
  }
}

function persistLyrics(key, value, expiry) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(LYRICS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const filtered = Array.isArray(list) ? list.filter((e) => e?.key !== key) : [];
    filtered.unshift({ key, value, expiry });
    window.localStorage.setItem(
      LYRICS_STORAGE_KEY,
      JSON.stringify(filtered.slice(0, MAX_CACHED_LYRICS))
    );
  } catch {
    // ignore quota errors
  }
}

loadStoredLyrics();

function fetchWithTimeout(url, signal, timeoutMs = 8000) {
  const timeoutSignal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined;
  const combined =
    signal && timeoutSignal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal || signal;
  return fetch(url, combined ? { signal: combined } : undefined);
}

export async function fetchTrackLyrics(song, { signal } = {}) {
  if (!song?.title) return { syncedLines: [], plainLyrics: '' };

  const key = cacheKeyForSong(song);
  const cached = memoryCache.get(key);
  if (cached && cached.expiry > Date.now()) {
    return cached.value;
  }
  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const title = cleanTrackTitle(song.title);
  const artist = (song.artist || '').split(',')[0].trim();

  const job = (async () => {
    const directUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
    const res = await fetchWithTimeout(directUrl, signal);
    let data = res.ok ? await res.json() : null;

    if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
      const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`.trim())}`;
      const sRes = await fetchWithTimeout(searchUrl, signal);
      if (sRes.ok) {
        const list = await sRes.json();
        data =
          list.find((item) => item.syncedLyrics) ||
          list.find((item) => item.plainLyrics) ||
          null;
      }
    }

    const result = {
      syncedLines: data?.syncedLyrics ? parseLrc(data.syncedLyrics) : [],
      plainLyrics: !data?.syncedLyrics && data?.plainLyrics ? data.plainLyrics : '',
    };

    if (result.syncedLines.length > 0 || result.plainLyrics) {
      const expiry = Date.now() + LYRICS_TTL_MS;
      memoryCache.set(key, { value: result, expiry });
      persistLyrics(key, result, expiry);
    }

    return result;
  })();

  inFlight.set(key, job);
  try {
    return await job;
  } finally {
    if (inFlight.get(key) === job) inFlight.delete(key);
  }
}

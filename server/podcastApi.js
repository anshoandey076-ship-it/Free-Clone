import { URL } from 'node:url';

const PODCAST_CACHE_TTL_MS = 10 * 60 * 1000;
let popularPodcastsCache = { data: null, expiresAt: 0 };
const searchCache = new Map();
const showCache = new Map();

// Simple LRU eviction for unbounded caches. Caps at ~200 entries; oldest
// (first-inserted) entry is evicted when full. Uses Map's insertion-order.
const LRU_MAX = 200;
function setWithEviction(cache, key, value) {
  if (cache.size >= LRU_MAX) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, value);
}

export function isSafeFeedUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function decodeXmlEntities(text = '') {
  return String(text)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseItunesDuration(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).trim();
  if (/^\d+$/.test(cleaned)) return Number(cleaned);
  const parts = cleaned.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function extractTag(block, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, 'i').exec(block);
  return match ? decodeXmlEntities(match[1]) : '';
}

function extractAttr(block, tagName, attrName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagMatch = new RegExp(`<${escaped}\\s+[^>]*>`, 'i').exec(block);
  if (!tagMatch) return '';
  const attrMatch = new RegExp(`${attrName}=["']([^"']+)["']`, 'i').exec(tagMatch[0]);
  return attrMatch ? attrMatch[1].replace(/&amp;/g, '&') : '';
}

export function parsePodcastRss(xml, showMeta = {}) {
  const showId = String(showMeta.id || '');
  const showTitle = showMeta.title || extractTag(xml, 'title') || 'Podcast';
  const showCover =
    showMeta.cover ||
    extractAttr(xml, 'itunes:image', 'href') ||
    extractTag(xml, 'url') ||
    '';
  const showPublisher =
    showMeta.publisher ||
    extractTag(xml, 'itunes:author') ||
    'Podcast Host';
  const showDescription =
    showMeta.description ||
    extractTag(xml, 'itunes:summary') ||
    extractTag(xml, 'description') ||
    '';

  const items = [];
  const itemRegex = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let match;
  let count = 0;

  while ((match = itemRegex.exec(xml)) !== null && count < 60) {
    const block = match[1];
    const audioUrl = extractAttr(block, 'enclosure', 'url');
    if (!audioUrl || !isSafeFeedUrl(audioUrl)) continue;

    const title = extractTag(block, 'title') || `Episode ${count + 1}`;
    const guid = extractTag(block, 'guid') || `${showId}-ep-${count}`;
    const pubDate = extractTag(block, 'pubDate') || '';
    const duration = parseItunesDuration(extractTag(block, 'itunes:duration'));
    const description =
      extractTag(block, 'itunes:summary') || extractTag(block, 'description') || '';
    const epCover = extractAttr(block, 'itunes:image', 'href') || showCover;

    const idHash = guid
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(-24) || `ep${count}`;

    items.push({
      id: `pod-${showId}-${idHash}`,
      type: 'episode',
      showId,
      showTitle,
      title,
      artist: showTitle,
      publisher: showPublisher,
      album: showTitle,
      description: description.slice(0, 320),
      publishedAt: pubDate,
      duration,
      cover: epCover,
      streamUrl: audioUrl,
      genre: showMeta.genre || 'Podcast',
    });
    count += 1;
  }

  return {
    show: {
      id: showId,
      title: showTitle,
      publisher: showPublisher,
      description: showDescription.slice(0, 500),
      cover: showCover,
      genre: showMeta.genre || 'Podcast',
      episodeCount: items.length,
    },
    episodes: items,
  };
}

function mapItunesPodcast(item) {
  if (!item?.collectionId || !item?.collectionName) return null;
  return {
    id: String(item.collectionId),
    title: item.collectionName,
    publisher: item.artistName || 'Podcast',
    genre: item.primaryGenreName || 'Podcast',
    cover: item.artworkUrl600 || item.artworkUrl100 || '',
    feedUrl: item.feedUrl || '',
    trackCount: item.trackCount || 0,
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'VibeStream/1.0 Podcast Reader' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPodcasts(query = 'music technology') {
  const q = String(query || '').trim();
  if (!q) return [];

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const url = `https://itunes.apple.com/search?media=podcast&limit=12&term=${encodeURIComponent(q)}`;
  const json = await fetchJsonWithTimeout(url);
  const results = (json?.results || [])
    .map(mapItunesPodcast)
    .filter((p) => p && p.feedUrl && isSafeFeedUrl(p.feedUrl));

  setWithEviction(searchCache, cacheKey, {
    data: results,
    expiresAt: Date.now() + PODCAST_CACHE_TTL_MS,
  });
  return results;
}

export async function getPopularPodcasts() {
  if (popularPodcastsCache.data && popularPodcastsCache.expiresAt > Date.now()) {
    return popularPodcastsCache.data;
  }

  try {
    const [musicShows, techShows] = await Promise.allSettled([
      searchPodcasts('music stories interviews'),
      searchPodcasts('design technology science'),
    ]);
    const combined = [];
    const seen = new Set();
    for (const r of [musicShows, techShows]) {
      if (r.status === 'fulfilled') {
        for (const p of r.value) {
          if (!seen.has(p.id)) {
            seen.add(p.id);
            combined.push(p);
          }
        }
      }
    }
    const finalList = combined.slice(0, 12);
    popularPodcastsCache = {
      data: finalList,
      expiresAt: Date.now() + PODCAST_CACHE_TTL_MS,
    };
    return finalList;
  } catch {
    return popularPodcastsCache.data || [];
  }
}

export async function getPodcastDetails(collectionId) {
  const id = String(collectionId || '').replace(/[^0-9]/g, '');
  if (!id) {
    throw new Error('Invalid podcast id');
  }

  const cached = showCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const lookupUrl = `https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=podcast`;
  const lookup = await fetchJsonWithTimeout(lookupUrl);
  const meta = mapItunesPodcast(lookup?.results?.[0]);
  if (!meta || !meta.feedUrl || !isSafeFeedUrl(meta.feedUrl)) {
    throw new Error('Podcast feed unavailable');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let xml = '';
  try {
    const rssRes = await fetch(meta.feedUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'VibeStream/1.0 Podcast Reader' },
    });
    if (!rssRes.ok) throw new Error(`RSS HTTP ${rssRes.status}`);
    xml = await rssRes.text();
  } finally {
    clearTimeout(timer);
  }

  const parsed = parsePodcastRss(xml, meta);
  setWithEviction(showCache, id, {
    data: parsed,
    expiresAt: Date.now() + PODCAST_CACHE_TTL_MS,
  });
  return parsed;
}

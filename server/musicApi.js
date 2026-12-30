import {
  getPopularPodcasts,
  getPodcastDetails,
  searchPodcasts,
} from './podcastApi.js';
import { Innertube, UniversalCache, Platform } from 'youtubei.js';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const execFileAsync = promisify(execFile);

// Provide JS evaluator so YTMUSIC / WEB_REMIX formats decipher `n` and `sig` parameters cleanly
Platform.shim.eval = async (data, env) => {
  const props = [];
  if (env.n) props.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
  if (env.sig) props.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
  const code = `${data.output}\nreturn { ${props.join(', ')} }`;
  return new Function(code)();
};

let ytPromise = null;
let homeCache = { data: null, expiresAt: 0 };
const metaCache = new Map();
const inFlightExtractions = new Map();
// Resolved upstream stream URLs (videoId -> {url,duration,title,source,expiresAt}).
// YouTube signed URLs stay valid for hours; 20 min is safely inside that.
const streamCandidateCache = new Map();
const STREAM_CANDIDATE_TTL_MS = 20 * 60 * 1000;

const HOME_TTL_MS = 15 * 60 * 1000;
const AUDIO_CACHE_DIR = path.join(os.tmpdir(), 'catalyst-audio-cache');
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const PIPED_INSTANCES = (process.env.PIPED_API_INSTANCES || 'https://api.piped.private.coffee')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Simple LRU eviction for unbounded caches. Caps at ~500 entries; oldest
// (first-inserted) entry is evicted when full. Uses Map's insertion-order.
const LRU_MAX = 500;
function setWithEviction(cache, key, value) {
  if (cache.size >= LRU_MAX) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, value);
}

async function ensureCacheDir() {
  await fsp.mkdir(AUDIO_CACHE_DIR, { recursive: true });
}

async function getInnertube() {
  if (!ytPromise) {
    ytPromise = Innertube.create({
      cache: new UniversalCache(false),
      generate_session_locally: true,
      retrieve_player: true,
    }).catch((err) => {
      ytPromise = null;
      throw err;
    });
  }
  return ytPromise;
}

function sanitizeId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function upgradeThumbnail(url) {
  if (!url) return '';
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/, '=w226-h226-l85-rw');
  }
  return url;
}

function pickThumbnail(item) {
  const list =
    item?.thumbnails ||
    item?.thumbnail?.contents ||
    item?.thumbnail?.thumbnails ||
    [];
  const best = list[list.length - 1] || list[0];
  return upgradeThumbnail(best?.url || '');
}

function parseDurationText(text) {
  if (!text || typeof text !== 'string') return 0;
  const parts = text.trim().split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function mapSongItem(item, fallbackGenre = 'YouTube Music') {
  if (!item?.id) return null;
  const artistsList = item.artists?.length
    ? item.artists
    : item.authors?.length
    ? item.authors
    : [];
  const primaryArtist = artistsList[0];
  const artistNames = artistsList.map((a) => a.name).filter(Boolean).join(', ');

  let duration = item.duration?.seconds || 0;
  if (!duration && item.duration?.text) {
    duration = parseDurationText(item.duration.text);
  }

  let subtitleArtist = '';
  if (!artistNames && Array.isArray(item.flex_columns) && item.flex_columns[1]) {
    const sub = item.flex_columns[1]?.title?.text || '';
    subtitleArtist = sub.split('•')[0]?.trim() || '';
  }

  return {
    id: item.id,
    title: item.title || 'Unknown Track',
    artist: artistNames || subtitleArtist || 'Unknown Artist',
    artistId: primaryArtist?.channel_id || primaryArtist?.id || '',
    album: item.album?.name || 'Single',
    duration,
    cover: pickThumbnail(item) || `https://i.ytimg.com/vi_webp/${item.id}/hqdefault.webp`,
    genre: fallbackGenre,
  };
}

function mapArtistItem(item) {
  const id = item?.id || item?.endpoint?.payload?.browseId;
  if (!id || !item?.name) return null;
  return {
    id,
    name: item.name,
    genre: item.subscribers ? `${item.subscribers}` : 'Popular Artist',
    monthlyListeners: item.subscribers || 'YouTube Music Artist',
    verified: true,
    accent: '#1DB954',
    avatar: pickThumbnail(item),
  };
}

async function pipedSearchFallback(query) {
  let lastErr = new Error('No Piped instances configured');
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(
        `${base}/search?q=${encodeURIComponent(query)}&filter=music_songs`,
        { headers: { 'User-Agent': BROWSER_USER_AGENT }, signal: AbortSignal.timeout(7000) }
      );
      if (!res.ok) throw new Error(`Piped search failed (${base}): ${res.status}`);
      const data = await res.json();
      const songs = (data.items || [])
        .filter((i) => i.url?.includes('v='))
        .map((i) => {
          const id = i.url.split('v=')[1]?.split('&')[0];
          return {
            id,
            title: i.title || 'Unknown Track',
            artist: i.uploaderName || 'Unknown Artist',
            artistId: i.uploaderUrl?.split('/').pop() || '',
            album: 'YouTube Music',
            duration: Number(i.duration) || 0,
            cover: i.thumbnail || `https://i.ytimg.com/vi_webp/${id}/hqdefault.webp`,
            genre: 'Music',
          };
        });
      if (songs.length > 0) return { songs, artists: [] };
    } catch (err) {
      lastErr = err;
      console.warn('[musicApi] Piped search fallback error:', err.message);
    }
  }
  throw lastErr;
}

async function pipedAudioFallback(videoId) {
  let lastErr = new Error('No Piped instances configured');
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(`${base}/streams/${encodeURIComponent(videoId)}`, {
        headers: { 'User-Agent': BROWSER_USER_AGENT },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) throw new Error(`Piped stream HTTP ${res.status}`);
      const data = await res.json();
      const audioStreams = (data.audioStreams || []).filter((s) => s?.url && !s.videoOnly);
      if (!audioStreams.length) throw new Error('Piped returned no audio streams');
      // Prefer M4A/MP4 for broadest browser + WebView2 compatibility, then highest bitrate
      audioStreams.sort((a, b) => {
        const aM4a = /mp4|m4a|aac/i.test(a.mimeType || a.format || '') ? 1 : 0;
        const bM4a = /mp4|m4a|aac/i.test(b.mimeType || b.format || '') ? 1 : 0;
        if (aM4a !== bM4a) return bM4a - aM4a;
        return (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0);
      });
      const best = audioStreams[0];
      return {
        url: best.url,
        duration: Number(data.duration) || 0,
        title: data.title || '',
        source: 'piped',
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function searchMusic(query) {
  const q = query.trim();
  if (!q) return { songs: [], artists: [] };

  try {
    const yt = await getInnertube();
    const [songRes, artistRes] = await Promise.all([
      yt.music.search(q, { type: 'song' }),
      yt.music.search(q, { type: 'artist' }).catch(() => null),
    ]);

    const rawSongs =
      songRes.songs?.contents || songRes.contents?.[0]?.contents || [];
    const songs = rawSongs
      .map((item) => mapSongItem(item, 'Music'))
      .filter(Boolean)
      .slice(0, 30);

    const rawArtists =
      artistRes?.artists?.contents || artistRes?.contents?.[0]?.contents || [];
    const artists = rawArtists.map(mapArtistItem).filter(Boolean).slice(0, 12);

    if (songs.length > 0 || artists.length > 0) {
      return { songs, artists };
    }
  } catch (err) {
    console.warn('[musicApi] InnerTube search failed, trying fallback:', err.message);
  }

  return pipedSearchFallback(q);
}

export async function getHomeData() {
  if (homeCache.data && Date.now() < homeCache.expiresAt) {
    return homeCache.data;
  }

  const yt = await getInnertube();
  const [explore, hitsSearch, artistsSearch] = await Promise.all([
    yt.music.getExplore().catch(() => null),
    yt.music.search('global top hits', { type: 'song' }).catch(() => null),
    yt.music.search('popular music artists', { type: 'artist' }).catch(() => null),
  ]);

  const trendingSection = explore?.sections?.find(
    (s) => s.header?.title?.text?.toLowerCase() === 'trending'
  );
  const rawExploreSongs = trendingSection?.contents || [];
  const rawHitSongs =
    hitsSearch?.songs?.contents || hitsSearch?.contents?.[0]?.contents || [];

  const combined = new Map();
  for (const item of rawExploreSongs) {
    const mapped = mapSongItem(item, 'Trending');
    if (mapped) combined.set(mapped.id, mapped);
  }
  for (const item of rawHitSongs) {
    const mapped = mapSongItem(item, 'Top Hits');
    if (mapped && !combined.has(mapped.id)) {
      combined.set(mapped.id, mapped);
    }
  }

  const trendingSongs = Array.from(combined.values()).slice(0, 15);

  const rawArtists =
    artistsSearch?.artists?.contents ||
    artistsSearch?.contents?.[0]?.contents ||
    [];
  const popularArtists = rawArtists
    .map(mapArtistItem)
    .filter(Boolean)
    .slice(0, 6);

  const data = { trendingSongs, popularArtists };
  if (trendingSongs.length > 0) {
    homeCache = { data, expiresAt: Date.now() + HOME_TTL_MS };
  }
  return data;
}

export async function getArtistDetails(artistId) {
  const yt = await getInnertube();
  const artist = await yt.music.getArtist(artistId);
  const name = artist.header?.title?.text || 'Artist';
  const avatar =
    upgradeThumbnail(
      artist.header?.thumbnail?.contents?.slice(-1)[0]?.url || ''
    ) || '';
  const subs = artist.header?.subscription_button?.subscribe_count || '';

  const songsSection =
    artist.sections?.find((s) =>
      s.contents?.some((c) => c.id && (c.title || c.flex_columns))
    ) || artist.sections?.[0];

  const songs = (songsSection?.contents || [])
    .map((item) => mapSongItem(item, 'Artist Track'))
    .filter(Boolean)
    .map((s) => ({
      ...s,
      artist: s.artist === 'Unknown Artist' ? name : s.artist,
      artistId: s.artistId || artistId,
    }));

  return {
    artist: {
      id: artistId,
      name,
      genre: 'YouTube Music Artist',
      monthlyListeners: subs || 'Featured Artist',
      verified: true,
      accent: '#1DB954',
      avatar,
    },
    songs,
  };
}

function rememberStreamCandidate(videoId, candidate) {
  setWithEviction(streamCandidateCache, videoId, { ...candidate, expiresAt: Date.now() + STREAM_CANDIDATE_TTL_MS });
  return candidate;
}

async function resolveStreamCandidate(videoId) {
  const cached = streamCandidateCache.get(videoId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }
  streamCandidateCache.delete(videoId);

  const yt = await getInnertube();

  // 1. Try youtubei.js InnerTube clients in fallback order
  const attempts = [
    { client: 'WEB_EMBEDDED', useProg: false },
    { client: 'TV_EMBEDDED', useProg: false },
    { client: 'YTMUSIC', useProg: true },
    { client: 'YTMUSIC', useProg: false },
    { client: 'ANDROID', useProg: false },
    { client: 'IOS', useProg: false },
  ];

  const errors = [];

  for (const { client, useProg } of attempts) {
    try {
      const info = await yt.getBasicInfo(videoId, { client });
      const format = useProg
        ? info.streaming_data?.formats?.[0]
        : info.chooseFormat({ type: 'audio', quality: 'best' });
      if (!format) {
        const msg = `${client}(${useProg ? 'prog' : 'audio'}): no format available`;
        errors.push(msg);
        console.warn(`[musicApi] ${videoId} -> ${msg}`);
        continue;
      }

      const url = await format.decipher(yt.session.player);
      if (!url) {
        const msg = `${client}(${useProg ? 'prog' : 'audio'}): decipher returned empty URL`;
        errors.push(msg);
        console.warn(`[musicApi] ${videoId} -> ${msg}`);
        continue;
      }

      const probe = await fetch(url, {
        headers: { Range: 'bytes=0-1023', 'User-Agent': BROWSER_USER_AGENT },
        signal: AbortSignal.timeout(3000),
      });
      if (!probe.ok && probe.status !== 206) {
        const msg = `${client}(${useProg ? 'prog' : 'audio'}): upstream HTTP ${probe.status}`;
        errors.push(msg);
        console.warn(`[musicApi] ${videoId} -> ${msg}`);
        continue;
      }

      console.log(`[musicApi] Resolved ${videoId} via ${client}/${useProg ? 'prog' : 'audio'}`);
      return rememberStreamCandidate(videoId, {
        url,
        duration: info.basic_info?.duration || 0,
        title: info.basic_info?.title || '',
        source: `${client}/${useProg ? 'prog' : 'audio'}`,
      });
    } catch (err) {
      const msg = `${client}(${useProg ? 'prog' : 'audio'}): ${err.message}`;
      errors.push(msg);
      console.warn(`[musicApi] ${videoId} -> ${msg}`);
    }
  }

  // 2. Fallback: yt-dlp direct audio URL extraction (handles cloud datacenter 403s)
  try {
    const { stdout } = await execFileAsync(
      'yt-dlp',
      [
        '-f',
        'bestaudio[ext=m4a]/bestaudio',
        '--no-playlist',
        '--no-warnings',
        '--extractor-args',
        'youtube:player_client=tv,web_embedded,mweb,android',
        '-g',
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      { timeout: 20000 }
    );
    const ytdlpUrl = stdout.trim().split(/\r?\n/)[0];
    if (ytdlpUrl && /^https?:\/\//.test(ytdlpUrl)) {
      console.log(`[musicApi] Resolved ${videoId} URL via yt-dlp`);
      return rememberStreamCandidate(videoId, {
        url: ytdlpUrl,
        duration: 0,
        title: '',
        source: 'yt-dlp',
      });
    }
    errors.push('yt-dlp(-g): returned empty URL');
  } catch (err) {
    const msg = err.code === 'ENOENT' ? 'yt-dlp: binary not installed' : `yt-dlp(-g): ${err.message}`;
    errors.push(msg);
    console.warn(`[musicApi] ${videoId} -> ${msg}`);
  }

  // 3. Fallback: Piped public audio stream API (bypasses Render datacenter IP blocks)
  try {
    const pipedCandidate = await pipedAudioFallback(videoId);
    console.log(`[musicApi] Resolved ${videoId} URL via Piped fallback`);
    return rememberStreamCandidate(videoId, pipedCandidate);
  } catch (err) {
    const msg = `piped: ${err.message}`;
    errors.push(msg);
    console.warn(`[musicApi] ${videoId} -> ${msg}`);
  }

  throw new Error(
    `Could not extract audio stream for ${videoId}. (${errors.join(' | ')})`
  );
}

function extractViaYtDlpPipe(videoId, tmpPath) {
  return new Promise((resolve, reject) => {
    const ytdlp = spawn(
      'yt-dlp',
      [
        '-f',
        'bestaudio[ext=m4a]/bestaudio',
        '--no-playlist',
        '--no-warnings',
        '--extractor-args',
        'youtube:player_client=tv,web_embedded,mweb,android',
        '-o',
        '-',
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        'pipe:0',
        '-vn',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        tmpPath,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );

    let ytErr = '';
    let ffErr = '';
    ytdlp.stderr.on('data', (d) => { ytErr += d.toString(); });
    ffmpeg.stderr.on('data', (d) => { ffErr += d.toString(); });

    ytdlp.stdout.pipe(ffmpeg.stdin);
    ffmpeg.stdin.on('error', () => {});

    let finished = false;
    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      ytdlp.kill('SIGKILL');
      ffmpeg.kill('SIGKILL');
      reject(new Error('yt-dlp pipe extraction timed out'));
    }, 60000);

    ytdlp.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      ffmpeg.kill('SIGKILL');
      reject(err);
    });

    ffmpeg.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`yt-dlp pipe failed (ffmpeg ${code}): ${ytErr || ffErr}`));
      }
    });
  });
}

async function pruneCacheIfNeeded() {
  try {
    const files = await fsp.readdir(AUDIO_CACHE_DIR);
    const m4aFiles = files.filter((f) => f.endsWith('.m4a'));
    if (m4aFiles.length <= 25) return;
    const stats = await Promise.all(
      m4aFiles.map(async (f) => {
        const p = path.join(AUDIO_CACHE_DIR, f);
        const s = await fsp.stat(p);
        return { p, mtimeMs: s.mtimeMs };
      })
    );
    stats.sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const item of stats.slice(0, stats.length - 20)) {
      await fsp.unlink(item.p).catch(() => {});
    }
  } catch {
    // ignore cleanup errors
  }
}

export async function ensureAudioOnlyFile(rawVideoId) {
  const videoId = sanitizeId(rawVideoId);
  if (!videoId) throw new Error('Invalid video id');

  await ensureCacheDir();
  const finalPath = path.join(AUDIO_CACHE_DIR, `${videoId}.m4a`);

  // Return cached audio-only file if it exists
  try {
    const stat = await fsp.stat(finalPath);
    if (stat.size > 0) {
      const meta = metaCache.get(videoId) || {};
      return { filePath: finalPath, size: stat.size, duration: meta.duration || 0 };
    }
  } catch {
    // not cached yet
  }

  if (inFlightExtractions.has(videoId)) {
    return inFlightExtractions.get(videoId);
  }

  const job = (async () => {
    const tmpPath = path.join(
      AUDIO_CACHE_DIR,
      `${videoId}.${Date.now()}.tmp.m4a`
    );
    try {
      let duration = 0;
      try {
        const candidate = await resolveStreamCandidate(videoId);
        duration = candidate.duration || 0;
        setWithEviction(metaCache, videoId, { duration });

        // Extract ONLY audio stream (-vn -c:a copy) into faststart MP4 audio container
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-loglevel',
            'error',
            '-i',
            candidate.url,
            '-vn',
            '-c:a',
            'copy',
            '-movflags',
            '+faststart',
            tmpPath,
          ],
          { timeout: 60000 }
        );
      } catch (primaryErr) {
        console.warn(`[musicApi] Primary extraction failed for ${videoId}, trying yt-dlp stream pipe:`, primaryErr.message);
        await fsp.unlink(tmpPath).catch(() => {});
        try {
          await extractViaYtDlpPipe(videoId, tmpPath);
        } catch (pipeErr) {
          throw new Error(`${primaryErr.message} | yt-dlp-pipe: ${pipeErr.message}`);
        }
      }

      const tmpStat = await fsp.stat(tmpPath);
      if (tmpStat.size < 1024) {
        throw new Error(`Extracted audio file is empty (${tmpStat.size} bytes)`);
      }

      await fsp.rename(tmpPath, finalPath);
      const stat = await fsp.stat(finalPath);
      pruneCacheIfNeeded();

      return {
        filePath: finalPath,
        size: stat.size,
        duration: metaCache.get(videoId)?.duration || 0,
      };
    } catch (err) {
      await fsp.unlink(tmpPath).catch(() => {});
      throw err;
    } finally {
      inFlightExtractions.delete(videoId);
    }
  })();

  inFlightExtractions.set(videoId, job);
  return job;
}

function applyCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Content-Range, Accept-Ranges, Content-Length, Content-Type'
  );
}

function sendJson(res, status, payload, req = null) {
  applyCorsHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const json = JSON.stringify(payload);
  const accept = String(req?.headers?.['accept-encoding'] || '');
  if (json.length >= 1024 && !res.getHeader('Content-Encoding')) {
    if (/\bbr\b/i.test(accept)) {
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Vary', 'Accept-Encoding');
      return res.end(zlib.brotliCompressSync(json));
    }
    if (/\bgzip\b/i.test(accept)) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      return res.end(zlib.gzipSync(json));
    }
  }
  res.end(json);
}

// Simple in-memory sliding-window rate limiter (180 req/min per IP)
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 180;

function checkRateLimit(req) {
  const ip =
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  if (entry.count > RATE_LIMIT) return false;
  return true;
}

/**
 * Stream audio straight from the resolved upstream URL (no full-file ffmpeg
 * download first). Forwards Range requests so seeking works, mirrors CORS,
 * and aborts the upstream fetch when the client disconnects.
 * Returns true if the response was handled (headers sent).
 */
async function proxyStreamAudio(req, res, videoId) {
  const upstreamHeaders = { 'User-Agent': BROWSER_USER_AGENT };
  if (req.headers.range) upstreamHeaders.Range = req.headers.range;

  const controller = new AbortController();
  const onClose = () => controller.abort();
  req.on('close', onClose);

  let upstream = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let candidate;
    try {
      candidate = await resolveStreamCandidate(videoId);
    } catch {
      req.off('close', onClose);
      return false;
    }

    try {
      upstream = await fetch(candidate.url, {
        headers: upstreamHeaders,
        signal: controller.signal,
      });
    } catch (err) {
      streamCandidateCache.delete(videoId);
      if (attempt === 0 && !controller.signal.aborted) continue;
      req.off('close', onClose);
      console.warn(`[musicApi] Proxy fetch failed for ${videoId}:`, err.message);
      return false;
    }

    if (upstream.ok || upstream.status === 206) {
      break;
    }

    console.warn(`[musicApi] Proxy upstream HTTP ${upstream.status} for ${videoId} (attempt ${attempt + 1})`);
    streamCandidateCache.delete(videoId);
    if ((upstream.status === 403 || upstream.status === 404 || upstream.status === 410) && attempt === 0) {
      continue;
    }
    req.off('close', onClose);
    return false;
  }

  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    req.off('close', onClose);
    return false;
  }

  applyCorsHeaders(res);
  res.statusCode = upstream.status;
  const contentType = upstream.headers.get('content-type');
  res.setHeader('Content-Type', contentType || 'audio/mp4');
  res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  for (const h of ['content-length', 'content-range']) {
    const v = upstream.headers.get(h);
    if (v) res.setHeader(h, v);
  }

  if (!upstream.body) {
    req.off('close', onClose);
    res.end();
    return true;
  }

  const { Readable } = await import('node:stream');
  const nodeStream = Readable.fromWeb(upstream.body);
  nodeStream.on('error', () => {
    if (!res.writableEnded) res.end();
  });
  nodeStream.on('close', () => req.off('close', onClose));
  nodeStream.pipe(res);
  return true;
}

/** Legacy path: serve the locally extracted/cached .m4a file with Range support. */
async function serveAudioFile(req, res, videoId) {
  const { filePath, size } = await ensureAudioOnlyFile(videoId);
  const rangeHeader = req.headers.range;

  applyCorsHeaders(res);
  res.setHeader('Content-Type', 'audio/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    const start = match?.[1] ? parseInt(match[1], 10) : 0;
    const end = match?.[2] ? Math.min(parseInt(match[2], 10), size - 1) : size - 1;

    if (start >= size || start > end || Number.isNaN(start)) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.end();
    }

    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', end - start + 1);
    const stream = fs.createReadStream(filePath, { start, end });
    req.on('close', () => stream.destroy());
    return stream.pipe(res);
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', size);
  const stream = fs.createReadStream(filePath);
  req.on('close', () => stream.destroy());
  return stream.pipe(res);
}

const readCache = new Map();
const readInflight = new Map();
const READ_CACHE_TTL = {
  '/api/home': 15 * 60 * 1000,
  '/api/search': 30 * 60 * 1000,
  '/api/artist': 15 * 60 * 1000,
  '/api/podcast': 15 * 60 * 1000,
  '/api/podcasts': 15 * 60 * 1000,
};

function readCacheTtl(pathname) {
  return READ_CACHE_TTL[pathname] || 0;
}

async function cachedRead(key, ttl, builder) {
  const cached = readCache.get(key);
  if (cached && Date.now() < cached.expiry) return cached.data;
  if (readInflight.has(key)) return readInflight.get(key);

  const promise = (async () => {
    try {
      const data = await builder();
      setWithEviction(readCache, key, { data, expiry: Date.now() + ttl });
      return data;
    } catch (error) {
      readCache.delete(key);
      throw error;
    }
  })();

  readInflight.set(key, promise);
  try {
    return await promise;
  } finally {
    if (readInflight.get(key) === promise) readInflight.delete(key);
  }
}

function setReadCacheHeaders(res, pathname) {
  const ttl = readCacheTtl(pathname);
  const maxAge = Math.max(1, Math.round(ttl / 1000));
  res.setHeader(
    'Cache-Control',
    `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=60`
  );
}

export function parsePaginationParams(searchParams, defaultLimit = 20, maxLimit = 50) {
  const rawOffset = Number(searchParams.get('offset'));
  const rawLimit = Number(searchParams.get('limit'));
  const hasOffset = searchParams.has('offset') && Number.isFinite(rawOffset);
  const hasLimit = searchParams.has('limit') && Number.isFinite(rawLimit);
  const offset = hasOffset ? Math.max(0, Math.floor(rawOffset)) : 0;
  const limit = hasLimit
    ? Math.max(1, Math.min(maxLimit, Math.floor(rawLimit)))
    : defaultLimit;
  return { offset, limit, requested: hasOffset || hasLimit };
}

export function paginateList(items = [], offset = 0, limit = 20) {
  const list = Array.isArray(items) ? items : [];
  const total = list.length;
  const slice = list.slice(offset, offset + limit);
  return {
    items: slice,
    total,
    offset,
    limit,
    hasMore: offset + slice.length < total,
  };
}

export function createMusicApiMiddleware() {
  return async function musicApiMiddleware(req, res, next) {
    // Cheap liveness/warm-up endpoint (also used by the Vite dev middleware).
    if (req.url && (req.url === '/health' || req.url.startsWith('/health?'))) {
      applyCorsHeaders(res);
      return sendJson(res, 200, {
        ok: true,
        service: 'vibestream-audio-api',
        version: '1.0.0',
        uptime: Math.round(process.uptime()),
      });
    }

    if (!req.url?.startsWith('/api/')) {
      return next();
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    applyCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }

    if (!checkRateLimit(req)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' });
    }

    const reqUrl = new URL(req.url, 'http://localhost');
    const pathname = reqUrl.pathname;

    try {
      if (pathname === '/api/home') {
        const data = await cachedRead(`home:${reqUrl.search}`, readCacheTtl(pathname), async () => {
          const [homeRes, podRes] = await Promise.allSettled([
            getHomeData(),
            getPopularPodcasts(),
          ]);
          if (homeRes.status === 'rejected') {
            throw homeRes.reason;
          }
          return {
            ...homeRes.value,
            popularPodcasts: podRes.status === 'fulfilled' ? podRes.value : [],
          };
        });
        setReadCacheHeaders(res, pathname);
        return sendJson(res, 200, data, req);
      }

      if (pathname === '/api/podcasts') {
        const q = reqUrl.searchParams.get('q') || '';
        const { offset, limit } = parsePaginationParams(reqUrl.searchParams, 12, 24);
        const list = await cachedRead(`podcasts:${q}`, readCacheTtl(pathname), async () =>
          q ? await searchPodcasts(q) : await getPopularPodcasts()
        );
        const page = paginateList(list, offset, limit);
        setReadCacheHeaders(res, pathname);
        return sendJson(res, 200, {
          podcasts: page.items,
          pagination: {
            offset: page.offset,
            limit: page.limit,
            total: page.total,
            hasMore: page.hasMore,
          },
        }, req);
      }

      if (pathname === '/api/podcast') {
        const id = reqUrl.searchParams.get('id');
        if (!id) return sendJson(res, 400, { error: 'Missing podcast id' }, req);
        const { offset, limit } = parsePaginationParams(reqUrl.searchParams, 25, 60);
        const data = await cachedRead(`podcast:${id}`, readCacheTtl(pathname), () =>
          getPodcastDetails(id)
        );
        const page = paginateList(data.episodes, offset, limit);
        setReadCacheHeaders(res, pathname);
        return sendJson(res, 200, {
          show: data.show,
          episodes: page.items,
          pagination: {
            offset: page.offset,
            limit: page.limit,
            total: page.total,
            hasMore: page.hasMore,
          },
        }, req);
      }

      if (pathname === '/api/search') {
        const rawQ = reqUrl.searchParams.get('q') || '';
        const q = rawQ.trim();
        const { offset, limit } = parsePaginationParams(reqUrl.searchParams, 20, 30);
        const cacheKey = `search:${q.toLowerCase()}`;
        const data = await cachedRead(cacheKey, readCacheTtl(pathname), async () => {
          const [musicRes, podRes] = await Promise.allSettled([
            searchMusic(q),
            searchPodcasts(q),
          ]);
          if (musicRes.status === 'rejected') {
            throw musicRes.reason;
          }
          return {
            ...musicRes.value,
            podcasts: podRes.status === 'fulfilled' ? podRes.value : [],
          };
        });
        const songPage = paginateList(data.songs, offset, limit);
        const artistPage = paginateList(data.artists, offset, limit);
        const podcastPage = paginateList(data.podcasts, offset, limit);
        setReadCacheHeaders(res, pathname);
        return sendJson(res, 200, {
          songs: songPage.items,
          artists: artistPage.items,
          podcasts: podcastPage.items,
          pagination: {
            offset,
            limit,
            songsTotal: songPage.total,
            artistsTotal: artistPage.total,
            podcastsTotal: podcastPage.total,
            hasMore: songPage.hasMore || artistPage.hasMore || podcastPage.hasMore,
          },
        }, req);
      }

      if (pathname === '/api/artist') {
        const id = reqUrl.searchParams.get('id');
        if (!id) return sendJson(res, 400, { error: 'Missing artist id' }, req);
        const { offset, limit } = parsePaginationParams(reqUrl.searchParams, 25, 60);
        const data = await cachedRead(`artist:${id}`, readCacheTtl(pathname), () =>
          getArtistDetails(id)
        );
        const page = paginateList(data.songs, offset, limit);
        setReadCacheHeaders(res, pathname);
        return sendJson(res, 200, {
          artist: data.artist,
          songs: page.items,
          pagination: {
            offset: page.offset,
            limit: page.limit,
            total: page.total,
            hasMore: page.hasMore,
          },
        }, req);
      }

      if (pathname === '/api/audio-info') {
        const id = reqUrl.searchParams.get('id');
        if (!id) return sendJson(res, 400, { error: 'Missing video id' });
        const songId = sanitizeId(id);
        res.setHeader('Cache-Control', 'no-store');
        // Fast path: return the direct upstream audio stream URL (cached
        // in-memory by songId) so the browser streams directly without
        // proxying heavy audio bytes through this server.
        try {
          const candidate = await resolveStreamCandidate(songId);
          return sendJson(res, 200, {
            id,
            duration: candidate.duration || 0,
            mimeType: 'audio/mp4',
            streamUrl: candidate.url,
            direct: true,
          });
        } catch (resolveErr) {
          // Fall back to the extracted-file path, which has its own yt-dlp pipe.
          console.warn(`[musicApi] audio-info fast resolve failed for ${id}, using extracted file:`, resolveErr.message);
          const audio = await ensureAudioOnlyFile(id);
          return sendJson(res, 200, {
            id,
            duration: audio.duration,
            mimeType: 'audio/mp4',
            streamUrl: `/api/audio?id=${encodeURIComponent(id)}`,
            direct: false,
          });
        }
      }

      if (pathname === '/api/audio') {
        const id = reqUrl.searchParams.get('id');
        if (!id) {
          res.statusCode = 400;
          return res.end('Missing video id');
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Accept-Ranges', 'bytes');

        // Preferred: proxy the upstream stream directly so playback starts
        // immediately. Fall back to the extracted cached file if needed.
        const proxied = await proxyStreamAudio(req, res, sanitizeId(id)).catch((err) => {
          console.warn(`[musicApi] Audio proxy failed for ${id}:`, err.message);
          return false;
        });
        if (proxied || res.headersSent) return;
        return serveAudioFile(req, res, id);
      }

      return next();
    } catch (err) {
      console.error('[musicApi] Error handling', pathname, err);
      if (!res.headersSent) {
        return sendJson(res, 500, { error: err.message || 'Server error' });
      }
      if (!res.writableEnded) res.end();
    }
  };
}

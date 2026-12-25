/**
 * Thumbnail optimization helpers:
 * - Upgrades googleusercontent.com covers to WebP (-rw) at the needed display size.
 * - Upgrades YouTube hqdefault.jpg covers to WebP when appropriate, keeping
 *   standard JPEG fallback URLs available for onError handlers.
 */

export function toWebpThumb(url, size = 226) {
  if (!url || typeof url !== 'string') return '';
  if (url.includes('googleusercontent.com')) {
    const safeSize = Math.max(64, Math.min(544, Math.round(size)));
    if (/=w\d+-h\d+[^&]*/.test(url)) {
      return url.replace(/=w\d+-h\d+[^&]*/, `=w${safeSize}-h${safeSize}-l85-rw`);
    }
    if (/=s\d+[^&]*/.test(url)) {
      return url.replace(/=s\d+[^&]*/, `=s${safeSize}-l85-rw`);
    }
  }
  const ytMatch = /^https?:\/\/i\.ytimg\.com\/vi\/([a-zA-Z0-9_-]+)\/(hqdefault|mqdefault)\.jpg$/i.exec(
    url
  );
  if (ytMatch) {
    return `https://i.ytimg.com/vi_webp/${ytMatch[1]}/${ytMatch[2]}.webp`;
  }
  return url;
}

export function getFallbackThumb(songId) {
  return songId ? `https://i.ytimg.com/vi/${songId}/hqdefault.jpg` : '';
}

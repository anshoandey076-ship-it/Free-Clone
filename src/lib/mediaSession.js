// Browser Media Session API helpers for OS lock-screen info,
// notification bar artwork, and keyboard / headphone media keys.

export function isMediaSessionSupported() {
  return (
    typeof navigator !== 'undefined' &&
    'mediaSession' in navigator &&
    typeof MediaMetadata !== 'undefined'
  );
}

function buildArtworkUrl(url, size) {
  if (!url) return '';
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/, `=w${size}-h${size}-l90-rj`);
  }
  return url;
}

export function getArtworkList(song) {
  if (!song) return [];
  const artwork = [];
  const sizes = [96, 128, 256, 512];

  if (song.cover) {
    const isGoogle = song.cover.includes('googleusercontent.com');
    for (const sz of sizes) {
      const src = isGoogle ? buildArtworkUrl(song.cover, sz) : song.cover;
      const isWebp = src.includes('.webp') || /-rw(?:$|[?#&])/.test(src);
      artwork.push({
        src,
        sizes: `${sz}x${sz}`,
        type: isWebp ? 'image/webp' : 'image/jpeg',
      });
    }
  }

  // Fallback YouTube thumbnail for reliability if CDN rate-limits googleusercontent
  if (song.id && (!song.cover || !song.cover.includes('i.ytimg.com'))) {
    artwork.push({
      src: `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`,
      sizes: '480x360',
      type: 'image/jpeg',
    });
  }

  return artwork;
}

export function updateMediaSessionMetadata(song) {
  if (!isMediaSessionSupported()) return;
  try {
    if (!song) {
      navigator.mediaSession.metadata = null;
      return;
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title || 'Unknown Track',
      artist: song.artist || 'Unknown Artist',
      album: song.album || 'VibeStream',
      artwork: getArtworkList(song),
    });
  } catch {
    // Ignore browsers with partial MediaMetadata support
  }
}

export function updateMediaSessionPlaybackState(state) {
  if (!isMediaSessionSupported()) return;
  try {
    // Valid values: 'none' | 'paused' | 'playing'
    navigator.mediaSession.playbackState = state;
  } catch {
    // ignore
  }
}

export function updateMediaSessionPosition({ duration, position, playbackRate = 1 }) {
  if (!isMediaSessionSupported()) return;
  if (typeof navigator.mediaSession.setPositionState !== 'function') return;
  if (!Number.isFinite(duration) || duration <= 0) return;

  const safePosition = Math.max(
    0,
    Math.min(duration, Number.isFinite(position) ? position : 0)
  );
  const safeRate =
    Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;

  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: safeRate,
      position: safePosition,
    });
  } catch {
    // Ignore browsers rejecting transient position states
  }
}

export function registerMediaSessionHandlers(handlers) {
  if (!isMediaSessionSupported()) return () => {};

  const actionMap = [
    ['play', handlers.onPlay],
    ['pause', handlers.onPause],
    ['previoustrack', handlers.onPreviousTrack],
    ['nexttrack', handlers.onNextTrack],
    ['seekto', handlers.onSeekTo],
    ['seekbackward', handlers.onSeekBackward],
    ['seekforward', handlers.onSeekForward],
    ['stop', handlers.onStop],
  ];

  const registered = [];
  for (const [action, fn] of actionMap) {
    if (typeof fn !== 'function') continue;
    try {
      navigator.mediaSession.setActionHandler(action, fn);
      registered.push(action);
    } catch {
      // Action not supported on this browser/platform
    }
  }

  return () => {
    for (const action of registered) {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {
        // ignore
      }
    }
  };
}




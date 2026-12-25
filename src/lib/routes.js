/**
 * Bidirectional URL router mapping for VibeStream (Spotify Dark design system).
 * Keeps URLs shareable, bookmarkable, and synced with browser history across
 * web, Tauri desktop, and Capacitor mobile builds.
 */

export const SECTION_TITLES = {
  'trending-songs': 'Trending songs',
  'popular-artists': 'Popular artists',
  'popular-podcasts': 'Popular podcasts',
  'recently-played': 'Recently played',
  'jump-back-in': 'Jump back in',
  'made-for-you': 'Made for you',
};

export function parsePathname(pathname = '/', search = '') {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  if (clean === '/') {
    return { type: 'home' };
  }

  if (clean === '/search') {
    return {
      type: 'search',
      query: params.get('q') || '',
      filter: params.get('type') || 'all',
    };
  }

  if (clean.startsWith('/section/')) {
    const slug = decodeURIComponent(clean.slice('/section/'.length));
    if (SECTION_TITLES[slug]) {
      return { type: 'section', slug };
    }
    return { type: 'notfound' };
  }

  if (clean === '/collection') {
    return { type: 'library' };
  }

  if (clean === '/collection/tracks') {
    return { type: 'liked' };
  }

  if (clean === '/collection/episodes') {
    return { type: 'episodes' };
  }

  if (clean.startsWith('/playlist/')) {
    const id = decodeURIComponent(clean.slice('/playlist/'.length));
    return id ? { type: 'playlist', id } : { type: 'notfound' };
  }

  if (clean.startsWith('/artist/')) {
    const id = decodeURIComponent(clean.slice('/artist/'.length));
    return id ? { type: 'artist', id } : { type: 'notfound' };
  }

  if (clean.startsWith('/show/')) {
    const id = decodeURIComponent(clean.slice('/show/'.length));
    return id ? { type: 'show', id } : { type: 'notfound' };
  }

  if (clean === '/account') {
    return { type: 'account' };
  }

  if (clean === '/login' || clean === '/signin') {
    return { type: 'login' };
  }

  if (clean === '/signup') {
    return { type: 'signup' };
  }

  if (clean === '/legal/privacy') {
    return { type: 'legal', page: 'privacy' };
  }

  if (clean === '/legal/terms') {
    return { type: 'legal', page: 'terms' };
  }

  if (clean === '/support') {
    return { type: 'support' };
  }

  return { type: 'notfound' };
}

export function viewToPath(view) {
  if (!view || !view.type) return '/';

  switch (view.type) {
    case 'home':
      return '/';
    case 'search': {
      const params = new URLSearchParams();
      if (view.query?.trim()) params.set('q', view.query.trim());
      if (view.filter && view.filter !== 'all') params.set('type', view.filter);
      const qs = params.toString();
      return qs ? `/search?${qs}` : '/search';
    }
    case 'section':
      return `/section/${encodeURIComponent(view.slug || 'trending-songs')}`;
    case 'library':
      return '/collection';
    case 'liked':
      return '/collection/tracks';
    case 'episodes':
      return '/collection/episodes';
    case 'playlist':
      return `/playlist/${encodeURIComponent(view.id || '')}`;
    case 'artist':
      return `/artist/${encodeURIComponent(view.id || '')}`;
    case 'show':
      return `/show/${encodeURIComponent(view.id || '')}`;
    case 'account':
      return '/account';
    case 'login':
      return '/login';
    case 'signup':
      return '/signup';
    case 'legal':
      return view.page === 'terms' ? '/legal/terms' : '/legal/privacy';
    case 'support':
      return '/support';
    case 'notfound':
      return '/404';
    default:
      return '/';
  }
}

export function getPageTitle(view, meta = {}) {
  const base = 'VibeStream';
  if (!view) return `${base} — Music & Podcasts`;
  switch (view.type) {
    case 'home':
      return `${base} — Music & Podcasts`;
    case 'search':
      return view.query ? `Search "${view.query}" · ${base}` : `Search & Browse · ${base}`;
    case 'section':
      return `${SECTION_TITLES[view.slug] || 'Discover'} · ${base}`;
    case 'library':
      return `Your Library · ${base}`;
    case 'liked':
      return `Liked Songs · ${base}`;
    case 'episodes':
      return `Your Episodes · ${base}`;
    case 'playlist':
      return `${meta.playlistName || 'Playlist'} · ${base}`;
    case 'artist':
      return `${meta.artistName || 'Artist'} · ${base}`;
    case 'show':
      return `${meta.showTitle || 'Podcast Show'} · ${base}`;
    case 'account':
      return `Account & Settings · ${base}`;
    case 'login':
      return `Sign In · ${base}`;
    case 'signup':
      return `Create Account · ${base}`;
    case 'legal':
      return view.page === 'terms' ? `Terms & Attribution · ${base}` : `Privacy Policy · ${base}`;
    case 'support':
      return `Help & Shortcuts · ${base}`;
    default:
      return `Page Not Found (404) · ${base}`;
  }
}

export function getPageDescription(view, meta = {}) {
  if (!view) {
    return 'VibeStream — High-contrast dark music and podcast streaming player. Discover trending songs, popular artists, podcasts, and synced playlists.';
  }
  switch (view.type) {
    case 'home':
      return 'Stream trending songs, explore popular artists, and listen to top podcasts on VibeStream in a high-contrast dark interface.';
    case 'search':
      return view.query
        ? `Search results for "${view.query}" across songs, artists, podcasts, albums, and playlists on VibeStream.`
        : 'Browse genres, trending songs, and podcasts on VibeStream.';
    case 'section':
      return `Browse the full ${SECTION_TITLES[view.slug] || 'curated'} collection on VibeStream.`;
    case 'library':
      return 'Access your playlists, Liked Songs, and saved podcast episodes in your VibeStream library.';
    case 'liked':
      return 'Play and shuffle all the songs you have saved to Liked Songs on VibeStream.';
    case 'episodes':
      return 'Resume and manage your bookmarked podcast episodes on VibeStream.';
    case 'playlist':
      return meta.playlistName
        ? `Listen to the "${meta.playlistName}" playlist on VibeStream. Edit, reorder, and filter your favorite tracks.`
        : 'Listen to and organize custom playlists on VibeStream.';
    case 'artist':
      return meta.artistName
        ? `Play top tracks and follow ${meta.artistName} on VibeStream.`
        : 'Discover artist profiles and popular tracks on VibeStream.';
    case 'show':
      return meta.showTitle
        ? `Stream and bookmark episodes from ${meta.showTitle} on VibeStream.`
        : 'Stream podcast episodes with speed control and progress resume on VibeStream.';
    case 'account':
      return 'Manage your VibeStream profile, streaming quality, podcast playback speed, and accessibility settings.';
    case 'login':
      return 'Sign in to VibeStream to sync your liked songs and playlists across devices.';
    case 'signup':
      return 'Create a VibeStream account to save your liked songs and playlists across devices.';
    case 'legal':
      return view.page === 'terms'
        ? 'Read VibeStream terms of service, content attribution, and rights-holder contact information.'
        : 'Learn how VibeStream handles local browser storage, cloud sync security, and privacy.';
    case 'support':
      return 'Keyboard shortcuts, troubleshooting help, and contact options for VibeStream.';
    default:
      return 'The requested page could not be found on VibeStream. Return home or search for songs, artists, and podcasts.';
  }
}

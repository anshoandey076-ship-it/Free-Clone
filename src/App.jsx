import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AlertCircle, RefreshCw, WifiOff, X } from 'lucide-react';
import { INITIAL_PLAYLISTS } from './data/musicData';
import { supabase } from './lib/supabase';
import { apiUrl, apiRequest, COLD_START_TIMEOUT_MS, fetchAudioInfo, fallbackAudioUrl, getCachedSearch, warmUpApi } from './lib/api';
import {
  fetchUserLibrary,
  mergeGuestDataIntoCloud,
  addLikedSong,
  removeLikedSong,
  createCloudPlaylist,
  deleteCloudPlaylist,
  addSongToCloudPlaylist,
  removeSongFromCloudPlaylist,
  updateCloudPlaylist,
  reorderCloudPlaylistSongs,
  clearLibraryCache,
  formatSupabaseError,
} from './lib/cloudSync';
import { moveItem, runOptimisticMutation } from './lib/optimistic';
import {
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPosition,
  registerMediaSessionHandlers,
} from './lib/mediaSession';
import { parsePathname, viewToPath, getPageTitle, getPageDescription } from './lib/routes';
import { ThemeProvider } from './components/ThemeProvider';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import MainContent from './components/MainContent';
import PlayerBar from './components/PlayerBar';
import Footer from './components/Footer';
import {
  NowPlayingFullscreen,
  PlaylistModal,
  AuthModal,
  EqualizerPanel,
  LyricsPanel,
  ShareSheet,
  OnboardingModal,
  NowPlayingPanel,
  DynamicIsland,
  NotFound,
  LazySuspense,
} from './components/lazyViews';

// Memoize the shell so playback ticks (currentTime/duration) and unrelated
// state changes don't force full re-renders of the sidebar / top bar / main
// content / footer / now-playing panel. The memo only works because every
// function prop passed below is a stable useCallback.
const MemoSidebar = React.memo(Sidebar);
const MemoTopBar = React.memo(TopBar);
const MemoMainContent = React.memo(MainContent);
const MemoFooter = React.memo(Footer);
const MemoPlayerBar = React.memo(PlayerBar);

const STORAGE_KEYS = {
  LIKED: 'catalyst_liked_songs_v2',
  PLAYLISTS: 'catalyst_playlists_v2',
  TRACKS: 'catalyst_tracks_cache_v2',
  SEARCH_HISTORY: 'catalyst_search_history_v1',
  RECENTLY_PLAYED: 'vibestream_recently_played_v1',
  FOLLOWED_ARTISTS: 'vibestream_followed_artists_v1',
  SAVED_EPISODES: 'vibestream_saved_episodes_v1',
  EPISODE_PROGRESS: 'vibestream_episode_progress_v1',
  PREFS: 'vibestream_prefs_v1',
};

const MAX_SEARCH_HISTORY = 10;

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Separate from STORAGE_KEYS (existing keys/values are unchanged): last
// successful /api/home payload, used to paint instantly on startup.
const HOME_CACHE_KEY = 'vibestream_home_cache_v1';

function readHomeCache() {
  const cached = readStorage(HOME_CACHE_KEY, null);
  if (!cached || typeof cached !== 'object') return null;
  if (!Array.isArray(cached.trendingSongs) || cached.trendingSongs.length === 0) return null;
  return {
    trendingSongs: cached.trendingSongs,
    popularArtists: Array.isArray(cached.popularArtists) ? cached.popularArtists : [],
    popularPodcasts: Array.isArray(cached.popularPodcasts) ? cached.popularPodcasts : [],
  };
}

// Lightweight in-flight fallback while a lazy chunk (NowPlayingFullscreen,
// PlaylistModal) loads. Fixed-size so it never causes a layout shift.
function LazyChunkSpinner() {
  return (
    <div
      className="min-h-[60px] flex items-center justify-center text-[#1ED760]"
      role="status"
      aria-label="Loading"
    >
      <RefreshCw className="w-5 h-5 animate-spin" />
    </div>
  );
}

function AppContent() {
  const [navHistory, setNavHistory] = useState(() => {
    const initial =
      typeof window !== 'undefined'
        ? parsePathname(window.location.pathname, window.location.search)
        : { type: 'home' };
    return { stack: [initial], index: 0, dir: 'none' };
  });
  const activeView = navHistory.stack[navHistory.index] || { type: 'home' };
  const canGoBack = navHistory.index > 0;
  const canGoForward = navHistory.index < navHistory.stack.length - 1;

  const setActiveView = useCallback((viewOrUpdater) => {
    setNavHistory((prev) => {
      const current = prev.stack[prev.index] || { type: 'home' };
      const nextView =
        typeof viewOrUpdater === 'function' ? viewOrUpdater(current) : viewOrUpdater;
      if (!nextView) return prev;
      if (
        current.type === nextView.type &&
        (current.id || null) === (nextView.id || null) &&
        (current.slug || null) === (nextView.slug || null) &&
        (current.page || null) === (nextView.page || null)
      ) {
        return prev;
      }
      const trimmed = prev.stack.slice(0, prev.index + 1);
      const nextStack = [...trimmed, nextView].slice(-30);
      if (typeof window !== 'undefined') {
        const nextPath = viewToPath(nextView);
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (nextPath !== currentFull) {
          window.history.pushState(nextView, '', nextPath);
        }
      }
      return { stack: nextStack, index: nextStack.length - 1, dir: 'forward' };
    });
  }, []);

  const [searchQuery, setSearchQuery] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname === '/search'
      ? new URLSearchParams(window.location.search).get('q') || ''
      : ''
  );
  const [searchHistory, setSearchHistory] = useState(() =>
    readStorage(STORAGE_KEYS.SEARCH_HISTORY, [])
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Supabase Auth & Cloud Sync state
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle');
const [syncError, setSyncError] = useState(null);
  const activeUserIdRef = useRef(null);
  const syncSeqRef = useRef(0);
  const [authAnnouncement, setAuthAnnouncement] = useState('');

  // Live catalog state from Music & Podcast API — seeded from the last
  // successful fetch so first paint is instant; refreshed in the background.
  const [initialHomeCache] = useState(readHomeCache);
  const hasHomeDataRef = useRef(Boolean(initialHomeCache));
  const [trendingSongs, setTrendingSongs] = useState(() => initialHomeCache?.trendingSongs || []);
  const [popularArtists, setPopularArtists] = useState(() => initialHomeCache?.popularArtists || []);
  const [popularPodcasts, setPopularPodcasts] = useState(() => initialHomeCache?.popularPodcasts || []);
  const [homeLoading, setHomeLoading] = useState(() => !initialHomeCache);
  const [homeError, setHomeError] = useState(null);

  const [searchResults, setSearchResults] = useState({
    songs: [],
    artists: [],
    podcasts: [],
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const [artistDetail, setArtistDetail] = useState(null);
  const [artistLoading, setArtistLoading] = useState(false);

  const [podcastDetail, setPodcastDetail] = useState(null);
  const [podcastLoading, setPodcastLoading] = useState(false);
  const [podcastError, setPodcastError] = useState(null);

  // Persisted user data & preferences
  const [trackMap, setTrackMap] = useState(() => readStorage(STORAGE_KEYS.TRACKS, {}));
  const [likedIds, setLikedIds] = useState(() => readStorage(STORAGE_KEYS.LIKED, []));
  const [followedArtistIds, setFollowedArtistIds] = useState(() =>
    readStorage(STORAGE_KEYS.FOLLOWED_ARTISTS, [])
  );
  const [savedEpisodes, setSavedEpisodes] = useState(() =>
    readStorage(STORAGE_KEYS.SAVED_EPISODES, [])
  );
  const [episodeProgress, setEpisodeProgress] = useState(() =>
    readStorage(STORAGE_KEYS.EPISODE_PROGRESS, {})
  );
  const [prefs, setPrefs] = useState(() =>
    readStorage(STORAGE_KEYS.PREFS, { audioQuality: 'auto', playbackRate: 1 })
  );
  const [playlists, setPlaylists] = useState(() =>
    readStorage(STORAGE_KEYS.PLAYLISTS, INITIAL_PLAYLISTS)
  );

  // Live HTML5 <audio> playback state
  const audioRef = useRef(null);
  const playRequestIdRef = useRef(0);
  const playbackWatchdogRef = useRef(null);
  const playbackAttemptRef = useRef(null);
  const lastMediaPosSyncRef = useRef(0);
  const lastEpisodeSaveRef = useRef(0);

  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('all');

  // New feature states
  const [equalizerOpen, setEqualizerOpen] = useState(false);
  // Keep EqualizerPanel mounted once opened so its Web Audio MediaElementSource stays intact
  const [equalizerMounted, setEqualizerMounted] = useState(false);
  const [playerMode, setPlayerMode] = useState('hidden'); // 'hidden' | 'fullscreen' | 'island'
  const playerModeRef = useRef('hidden');
  const [isMorphing, setIsMorphing] = useState(false);
  const [islandVisible, setIslandVisible] = useState(false);
  const morphTimeoutRef = useRef(null);
  const islandRevealRef = useRef(null);
  useEffect(() => {
    playerModeRef.current = playerMode;
  }, [playerMode]);
  useEffect(() => {
    return () => {
      if (morphTimeoutRef.current) clearTimeout(morphTimeoutRef.current);
      if (islandRevealRef.current) clearTimeout(islandRevealRef.current);
    };
  }, []);
  const triggerIslandMorph = useCallback(() => {
    if (playerModeRef.current !== 'fullscreen') return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setPlayerMode('island');
      setIsMorphing(false);
      setIslandVisible(true);
      return;
    }
    if (morphTimeoutRef.current) clearTimeout(morphTimeoutRef.current);
    if (islandRevealRef.current) clearTimeout(islandRevealRef.current);
    setIsMorphing(true);
    setIslandVisible(false);
    islandRevealRef.current = window.setTimeout(() => {
      setIslandVisible(true);
      islandRevealRef.current = null;
    }, 250);
    morphTimeoutRef.current = window.setTimeout(() => {
      setPlayerMode('island');
      setIsMorphing(false);
      morphTimeoutRef.current = null;
    }, 500);
  }, []);
  const [nowPlayingPanelOpen, setNowPlayingPanelOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState(() =>
    readStorage(STORAGE_KEYS.RECENTLY_PLAYED, [])
  );
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimerRef = useRef(null);
  const toastSeqRef = useRef(0);
  const searchInputRef = useRef(null);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState({ type: null, data: null });
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [sleepTimer, setSleepTimer] = useState(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState(0);
  const sleepTimerRef = useRef(null);

  const currentSong = queue[currentIndex] || null;

  const cacheTracks = useCallback((songs) => {
    if (!Array.isArray(songs) || songs.length === 0) return;
    setTrackMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const s of songs) {
        if (s?.id) {
          next[s.id] = { ...(next[s.id] || {}), ...s };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  // O(1) membership test for the "liked" check instead of likedIds.includes()
  // per row (which is O(n) per row → O(n²) across the list maps in MainContent).
  const likedSet = useMemo(() => new Set(likedIds), [likedIds]);

  // Persist user collections to localStorage when browsing as a guest
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.LIKED, JSON.stringify(likedIds));
    } catch {}
  }, [likedIds, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(playlists));
    } catch {}
  }, [playlists, user]);

  useEffect(() => {
    if (user) return;

    // Cap trackMap to prevent unbounded localStorage growth. Never remove:
    // - songs the user has liked
    // - songs in any playlist
    // - songs currently in playback queue
    // - the currently playing song (even if not in queue)
    const MAX_TRACKS = 400;

    const protectedIds = new Set();
    // Liked songs
    likedIds.forEach((id) => protectedIds.add(id));
    // Songs in playlists
    playlists.forEach((pl) => pl.songIds.forEach((id) => protectedIds.add(id)));
    // Songs in queue
    queue.forEach((song) => song && protectedIds.add(song.id));
    // Current song
    if (currentSong?.id) protectedIds.add(currentSong.id);

    const allKeys = Object.keys(trackMap);
    const excess = allKeys.length - Math.max(protectedIds.size, MAX_TRACKS);

    if (excess > 0) {
      // Find non-protected keys to drop (oldest first = from the beginning)
      const unprotected = allKeys.filter((k) => !protectedIds.has(k));
      const toRemove = unprotected.slice(0, excess);
      toRemove.forEach((k) => delete trackMap[k]);
    }

    try {
      localStorage.setItem(STORAGE_KEYS.TRACKS, JSON.stringify(trackMap));
    } catch {}
  }, [trackMap, user, likedIds, playlists, queue, currentSong]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SEARCH_HISTORY, JSON.stringify(searchHistory));
    } catch {}
  }, [searchHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECENTLY_PLAYED, JSON.stringify(recentlyPlayed));
    } catch {}
  }, [recentlyPlayed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FOLLOWED_ARTISTS, JSON.stringify(followedArtistIds));
    } catch {}
  }, [followedArtistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED_EPISODES, JSON.stringify(savedEpisodes));
    } catch {}
  }, [savedEpisodes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.EPISODE_PROGRESS, JSON.stringify(episodeProgress));
    } catch {}
  }, [episodeProgress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);

  // Keep document title, meta description, and Open Graph tags synced with URL routes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const activePlaylist =
      activeView.type === 'playlist'
        ? playlists.find((p) => p.id === activeView.id)
        : null;
    const meta = {
      playlistName: activePlaylist?.name,
      artistName: activeView.type === 'artist' ? artistDetail?.artist?.name : undefined,
      showTitle: activeView.type === 'show' ? podcastDetail?.show?.title : undefined,
    };
    const title = getPageTitle(activeView, meta);
    const description = getPageDescription(activeView, meta);
    document.title = title;

    const setMeta = (selector, attr, key, value) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  }, [activeView, playlists, artistDetail, podcastDetail]);

  useEffect(() => {
    const onPopState = () => {
      if (playerModeRef.current === 'fullscreen') {
        triggerIslandMorph();
      }
      const next = parsePathname(window.location.pathname, window.location.search);
      setNavHistory((prev) => ({
        stack: [...prev.stack.slice(0, prev.index + 1), next].slice(-30),
        index: Math.min(prev.index + 1, 29),
      }));
      if (next.type === 'search') {
        setSearchQuery(next.query || '');
      } else {
        setSearchQuery('');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showToast = useCallback((msg, options = {}) => {
    const { actionLabel, onAction, duration } = options;
    const id = ++toastSeqRef.current;
    setToastMsg({ id, text: msg, actionLabel, onAction });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const ms = duration ?? (actionLabel ? 5000 : 2400);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), ms);
  }, []);

  const saveSearchQuery = useCallback((rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== q.toLowerCase());
      return [q, ...filtered].slice(0, MAX_SEARCH_HISTORY);
    });
  }, []);

  const removeSearchHistoryItem = useCallback((target) => {
    setSearchHistory((prev) => prev.filter((item) => item !== target));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    showToast('Search history cleared');
  }, [showToast]);

  const recordRecentlyPlayed = useCallback((song) => {
    if (!song?.id) return;
    setRecentlyPlayed((prev) => {
      const filtered = prev.filter((item) => item?.id !== song.id);
      return [song, ...filtered].slice(0, 12);
    });
  }, []);

  // Sleep timer countdown + pause on expiry
  useEffect(() => {
    if (!sleepTimer) return;
    if (sleepTimerRemaining <= 0) {
      const audio = audioRef.current;
      if (audio) audio.pause();
      setIsPlaying(false);
      setSleepTimer(null);
      return;
    }
    sleepTimerRef.current = setInterval(() => {
      setSleepTimerRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => {
      if (sleepTimerRef.current) {
        clearInterval(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
    };
  }, [sleepTimer, sleepTimerRemaining <= 0]);

  // Helper to sync user's cloud library cleanly
  const formatSyncError = useCallback((err) => formatSupabaseError(err), []);

const syncFromCloud = useCallback(
    async (sessionUser, shouldMergeGuest = false) => {
      if (!sessionUser?.id) return;
      const seq = ++syncSeqRef.current;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const guestLiked = readStorage(STORAGE_KEYS.LIKED, []);
        const guestPlaylists = readStorage(STORAGE_KEYS.PLAYLISTS, INITIAL_PLAYLISTS);
        const guestTracks = readStorage(STORAGE_KEYS.TRACKS, {});

        const cloud = shouldMergeGuest
          ? await mergeGuestDataIntoCloud(
              sessionUser.id,
              guestLiked,
              guestPlaylists,
              guestTracks
            )
          : await fetchUserLibrary(sessionUser.id);

        if (syncSeqRef.current !== seq || activeUserIdRef.current !== sessionUser.id) return;
        setLikedIds(cloud.likedIds);
        setPlaylists(cloud.playlists);
        setTrackMap((prev) => ({ ...prev, ...cloud.tracks }));
        setSyncStatus('synced');
      } catch (err) {
        if (syncSeqRef.current !== seq || activeUserIdRef.current !== sessionUser.id) return;
        setSyncStatus('error');
        setSyncError(formatSyncError(err));
      }
    },
    [formatSyncError]
  );

  const handleAuthenticated = useCallback(() => {
    setAuthAnnouncement('Signed in. Loading your library.');
    window.setTimeout(() => {
      const heading = document.querySelector('h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    }, 80);
  }, []);

  const retrySync = useCallback(() => {
    if (!user?.id) return;
    setSyncError(null);
    setSyncStatus('syncing');
    syncFromCloud(user, false);
  }, [user, syncFromCloud]);

  // Subscribe to Supabase auth session changes
  const hadInitialAuthRef = useRef(false);
  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user || null;
      const prevId = activeUserIdRef.current;

if (event === 'INITIAL_SESSION') {
        hadInitialAuthRef.current = true;
        activeUserIdRef.current = nextUser?.id || null;
        syncSeqRef.current += 1;
        if (nextUser) clearLibraryCache();
        setUser(nextUser);
        if (nextUser) {
          syncFromCloud(nextUser, false);
        }
        return;
      }

      if (event === 'SIGNED_IN' && nextUser) {
        activeUserIdRef.current = nextUser.id;
        syncSeqRef.current += 1;
        if (nextUser.id !== prevId) clearLibraryCache();
        setUser(nextUser);
        if (nextUser.id !== prevId) {
          syncFromCloud(nextUser, hadInitialAuthRef.current && !prevId);
        }
        return;
      }

      if (event === 'TOKEN_REFRESHED' && nextUser) {
        activeUserIdRef.current = nextUser.id;
        setUser(nextUser);
        return;
      }

if (event === 'SIGNED_OUT') {
        syncSeqRef.current += 1;
        activeUserIdRef.current = null;
        setUser(null);
        clearLibraryCache();
        setSyncStatus('idle');
        setSyncError(null);
        setLikedIds(readStorage(STORAGE_KEYS.LIKED, []));
        setPlaylists(readStorage(STORAGE_KEYS.PLAYLISTS, INITIAL_PLAYLISTS));
        setTrackMap(readStorage(STORAGE_KEYS.TRACKS, {}));
        setActiveView({ type: 'home' });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncFromCloud]);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut().catch(() => {});
  }, []);

  // Fetch Home Trending Songs & Popular Artists on mount.
  // Never blocks the shell: cached data paints first, this refreshes in the
  // background with an 8s timeout. Only shows a full loading/error state when
  // there is nothing cached to display.
  const loadHome = useCallback(async () => {
    if (!hasHomeDataRef.current) setHomeLoading(true);
    setHomeError(null);
    try {
      const data = await apiRequest('/api/home', {
        timeoutMs: COLD_START_TIMEOUT_MS,
        retries: 1,
        ttl: 300000,
      });
      const tSongs = data.trendingSongs || [];
      const pArtists = data.popularArtists || [];
      const pPodcasts = data.popularPodcasts || [];
      setTrendingSongs(tSongs);
      setPopularArtists(pArtists);
      setPopularPodcasts(pPodcasts);
      if (tSongs.length > 0) {
        hasHomeDataRef.current = true;
        try {
          localStorage.setItem(
            HOME_CACHE_KEY,
            JSON.stringify({
              trendingSongs: tSongs,
              popularArtists: pArtists,
              popularPodcasts: pPodcasts,
            })
          );
        } catch {}
      }
      cacheTracks(tSongs);
      setQueue((prev) => (prev.length === 0 ? tSongs : prev));
    } catch (err) {
      // Keep showing cached content on a background-refresh failure.
      if (!hasHomeDataRef.current) {
        setHomeError(
          err?.name === 'AbortError'
            ? 'Home took too long to load. Check your connection and retry.'
            : err.message || 'Failed to fetch trending music'
        );
      }
    } finally {
      setHomeLoading(false);
    }
  }, [cacheTracks]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  useEffect(() => {
    warmUpApi();
  }, []);

  // Live debounced search when typing in top search bar
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length >= 2) {
      setActiveView((prev) => (prev.type === 'search' ? prev : { type: 'search' }));
    }
    if (q.length < 2) {
      setSearchResults({ songs: [], artists: [], podcasts: [] });
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const cached = getCachedSearch(q);
    if (cached?.data) {
      const sList = cached.data.songs || [];
      const aList = cached.data.artists || [];
      const pList = cached.data.podcasts || [];
      setSearchResults({ songs: sList, artists: aList, podcasts: pList });
      setSearchError(null);
      setSearchLoading(false);
      cacheTracks(sList);
      if (q.length >= 2) saveSearchQuery(q);
      if (!cached.stale) {
        return () => {
          controller.abort();
        };
      }
      apiRequest(`/api/search?q=${encodeURIComponent(q)}`, {
        signal: controller.signal,
        timeoutMs: 12000,
        ttl: 5 * 60 * 1000,
        onFresh: (fresh) => {
          if (controller.signal.aborted || !fresh) return;
          const freshSongs = fresh.songs || [];
          setSearchResults({
            songs: freshSongs,
            artists: fresh.artists || [],
            podcasts: fresh.podcasts || [],
          });
          cacheTracks(freshSongs);
        },
      }).catch(() => {});
      return () => {
        controller.abort();
      };
    }

    setSearchLoading(true);
    setSearchError(null);

    const debounceMs = q.length >= 2 ? 180 : 300;
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiRequest(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
          timeoutMs: 12000,
          ttl: 5 * 60 * 1000,
        });
        const sList = data.songs || [];
        const aList = data.artists || [];
        const pList = data.podcasts || [];
        setSearchResults({ songs: sList, artists: aList, podcasts: pList });
        cacheTracks(sList);
        if (q.length >= 2) {
          saveSearchQuery(q);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSearchError(err.message || 'Search failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, cacheTracks, saveSearchQuery]);

  // Fetch artist details when viewing an artist
useEffect(() => {
    if (activeView.type !== 'artist' || !activeView.id) return;
    let cancelled = false;
    setArtistLoading(true);
    setArtistDetail(null);

    apiRequest(`/api/artist?id=${encodeURIComponent(activeView.id)}`, {
      timeoutMs: 8000,
      ttl: 300000,
    })
      .then((data) => {
        if (!cancelled) {
          setArtistDetail(data);
          cacheTracks(data.songs || []);
        }
      })
      .catch(() => {
        if (!cancelled) setArtistDetail(null);
      })
      .finally(() => {
        if (!cancelled) setArtistLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeView, cacheTracks]);

  // Fetch podcast show & episodes when viewing /show/:id
const loadPodcastShow = useCallback(async (showId, isCancelled = () => false) => {
    if (!showId) return;
    setPodcastLoading(true);
    setPodcastError(null);
    setPodcastDetail(null);
    try {
      const data = await apiRequest(`/api/podcast?id=${encodeURIComponent(showId)}`, {
        timeoutMs: 8000,
        ttl: 300000,
      });
      if (isCancelled()) return;
      setPodcastDetail(data);
    } catch (err) {
      if (!isCancelled()) setPodcastError(err.message || 'Unable to load podcast feed');
    } finally {
      if (!isCancelled()) setPodcastLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeView.type !== 'show' || !activeView.id) return;
    let cancelled = false;
    loadPodcastShow(activeView.id, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [activeView.type, activeView.id, loadPodcastShow]);

  // Sync HTML5 <audio> volume, mute, and podcast playback rate
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = currentSong?.type === 'episode' ? prefs.playbackRate || 1 : 1;
  }, [currentSong, prefs.playbackRate]);

  // Core audio stream loader & player (supports both YouTube tracks and direct podcast RSS enclosures)
  const loadAndPlayTrack = useCallback(
    async (song) => {
      const audio = audioRef.current;
      if (!audio || !song?.id) return;

      const reqId = ++playRequestIdRef.current;
      setIsLoadingAudio(true);
      setAudioError(null);
      const savedPos = song.type === 'episode' ? episodeProgress[song.id] || 0 : 0;
      setCurrentTime(savedPos);
      setDuration(song.duration || 0);
      audio.pause();

      if (playbackWatchdogRef.current) {
        clearTimeout(playbackWatchdogRef.current);
        playbackWatchdogRef.current = null;
      }

      const hasTauriObj =
        typeof window !== 'undefined' &&
        Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
      const hasTauriInvoke =
        typeof window !== 'undefined' &&
        typeof (window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke) === 'function';
      const tauriFlag = hasTauriInvoke ? 'yes' : hasTauriObj ? 'no(obj)' : 'no';

      const getHost = (rawUrl) => {
        try {
          return new URL(rawUrl).hostname;
        } catch {
          return 'unknown';
        }
      };

      const formatAudioDiag = (label, srcUrl, el, extra, errObj = null) => {
        const rs = errObj?.readyState ?? (el ? el.readyState : '?');
        const ns = errObj?.networkState ?? (el ? el.networkState : '?');
        const host = srcUrl ? getHost(srcUrl) : 'none';
        return `[${label} | tauri=${tauriFlag} | host=${host} | rs=${rs} ns=${ns}] ${extra}`;
      };

      const clearWatchdog = () => {
        if (playbackWatchdogRef.current) {
          clearTimeout(playbackWatchdogRef.current);
          playbackWatchdogRef.current = null;
        }
      };

      const startPlaybackWatchdog = (label, srcUrl, gen, timeoutMs = 10000) => {
        clearWatchdog();
        playbackWatchdogRef.current = window.setTimeout(() => {
          if (reqId !== playRequestIdRef.current) return;
          const attempt = playbackAttemptRef.current;
          if (attempt?.reqId !== reqId || attempt?.gen !== gen) return;
          if (attempt.isDirect && !attempt.fellBack && attempt.awaitingPlay) {
            return;
          }
          const el = audioRef.current;
          const started = el && !el.paused && el.readyState >= 3;
          if (started) return;
          const diag = formatAudioDiag(
            label,
            srcUrl,
            el,
            attempt?.directError
              ? `Direct: ${attempt.directError} | Watchdog ${Math.round(timeoutMs / 1000)}s`
              : `Watchdog timeout (${Math.round(timeoutMs / 1000)}s)`
          );
          try {
            el?.pause();
            el?.removeAttribute('src');
            el?.load();
          } catch {}
          setIsPlaying(false);
          setIsLoadingAudio(false);
          setAudioError(diag);
        }, timeoutMs);
      };

      const isPauseInterruptError = (err) => {
        const msg = String(err?.message || '').toLowerCase();
        return err?.name === 'AbortError' && msg.includes('interrupted by a call to pause');
      };

      const startAudioElement = async (srcUrl, label, attempt, { timeoutMs = 10000, isFallback = false } = {}) => {
        const gen = ++attempt.gen;
        clearWatchdog();

        if (isFallback) {
          try {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
          } catch {}
          await new Promise((resolve) => window.setTimeout(resolve, 0));
          if (reqId !== playRequestIdRef.current || attempt.gen !== gen) {
            const superseded = new Error('Playback attempt superseded');
            superseded.name = 'AbortError';
            throw superseded;
          }
        }

        startPlaybackWatchdog(label, srcUrl, gen, timeoutMs);
        audio.setAttribute('src', srcUrl);
        audio.playbackRate = song.type === 'episode' ? prefs.playbackRate || 1 : 1;
        audio.load();
        if (savedPos > 2) {
          try {
            audio.currentTime = savedPos;
          } catch {}
        }

        const playOnce = async () => {
          let timerId = null;
          try {
            await Promise.race([
              audio.play(),
              new Promise((_, reject) => {
                timerId = window.setTimeout(() => {
                  const e = new Error(`Audio took too long to start (${Math.round(timeoutMs / 1000)}s).`);
                  e.name = 'PlaybackTimeoutError';
                  reject(e);
                }, timeoutMs);
              }),
            ]);
          } finally {
            if (timerId) clearTimeout(timerId);
          }
        };

        try {
          await playOnce();
        } catch (err) {
          if (
            isPauseInterruptError(err) &&
            reqId === playRequestIdRef.current &&
            attempt.gen === gen &&
            audio.getAttribute('src') === srcUrl
          ) {
            await new Promise((resolve) => window.setTimeout(resolve, 100));
            if (reqId !== playRequestIdRef.current || attempt.gen !== gen) {
              throw err;
            }
            await playOnce();
            return;
          }
          err.readyState = audio.readyState;
          err.networkState = audio.networkState;
          err.mediaError = audio.error?.message || (audio.error?.code ? `mediaCode=${audio.error.code}` : '');
          if (err?.name === 'PlaybackTimeoutError' && attempt.gen === gen) {
            try {
              audio.pause();
              audio.removeAttribute('src');
              audio.load();
            } catch {}
          }
          throw err;
        }
      };

      let sourceLabel = 'unknown';
      let streamTarget = '';

      try {
        let isDirectStream = false;
        if (song.type === 'episode' && song.streamUrl) {
          streamTarget = song.streamUrl;
          sourceLabel = 'podcast';
        } else {
          sourceLabel = hasTauriInvoke ? 'yt-dlp-call' : 'render-call';
          const info = await fetchAudioInfo(song.id);
          if (reqId !== playRequestIdRef.current) return;

          if (!info?.streamUrl) {
            throw new Error('Server did not return a valid audio stream URL.');
          }
          sourceLabel = info.source || 'render-api';
          if (info.duration > 0) {
            setDuration(info.duration);
            cacheTracks([{ ...song, duration: info.duration }]);
          }
          streamTarget = apiUrl(info.streamUrl);
          isDirectStream = /^https?:\/\//i.test(info.streamUrl) && !info.streamUrl.includes('/api/audio');
        }

        const attempt = {
          reqId,
          gen: 0,
          song,
          sourceLabel,
          isDirect: isDirectStream,
          fellBack: false,
          awaitingPlay: true,
          directError: '',
        };
        playbackAttemptRef.current = attempt;

        try {
          await startAudioElement(streamTarget, sourceLabel, attempt, {
            timeoutMs: 10000,
            isFallback: false,
          });
        } catch (playErr) {
          if (reqId !== playRequestIdRef.current) return;
          const directReason = [playErr?.message || String(playErr), playErr?.mediaError]
            .filter(Boolean)
            .join(' ');
          attempt.directError = formatAudioDiag(sourceLabel, streamTarget, audio, directReason, playErr);
          const proxyUrl = song.type !== 'episode' ? fallbackAudioUrl(song.id) : '';
          if (attempt.isDirect && !attempt.fellBack && proxyUrl && streamTarget !== proxyUrl) {
            console.warn('[VibeStream] Direct audio URL failed, falling back to /api/audio:', attempt.directError);
            attempt.fellBack = true;
            attempt.isDirect = false;
            attempt.awaitingPlay = true;
            streamTarget = proxyUrl;
            sourceLabel = 'render-fallback';
            try {
              await startAudioElement(proxyUrl, sourceLabel, attempt, {
                timeoutMs: 20000,
                isFallback: true,
              });
            } catch (fallbackErr) {
              const fbReason = [fallbackErr?.message || String(fallbackErr), fallbackErr?.mediaError]
                .filter(Boolean)
                .join(' ');
              const fbDiag = formatAudioDiag(sourceLabel, proxyUrl, audio, fbReason, fallbackErr);
              throw new Error(`${attempt.directError} | Fallback: ${fbDiag}`);
            }
          } else {
            throw new Error(attempt.directError);
          }
        } finally {
          if (playbackAttemptRef.current === attempt) {
            attempt.awaitingPlay = false;
          }
        }

        if (reqId !== playRequestIdRef.current) return;
        clearWatchdog();
        setIsPlaying(true);
        recordRecentlyPlayed(song);
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        clearWatchdog();
        if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
          setIsPlaying(false);
          setAudioError(
            formatAudioDiag(sourceLabel, streamTarget, audio, 'Fetch timed out loading audio info.')
          );
          return;
        }
        setIsPlaying(false);
        const msg = err.message || 'Audio playback failed or was blocked by the browser.';
        setAudioError(msg.startsWith('[') ? msg : formatAudioDiag(sourceLabel, streamTarget, audio, msg));
      } finally {
        if (reqId === playRequestIdRef.current) {
          setIsLoadingAudio(false);
        }
      }
    },
    [cacheTracks, episodeProgress, prefs.playbackRate, recordRecentlyPlayed]
  );

  const handleTogglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (!audio.getAttribute('src')) {
      loadAndPlayTrack(currentSong);
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        setAudioError(null);
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        setAudioError(err.message || 'Could not resume audio');
      }
    }
  }, [currentSong, isPlaying, loadAndPlayTrack]);

  const handleSkipBy = useCallback(
    (deltaSeconds) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxDur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : duration || audio.currentTime + Math.abs(deltaSeconds);
      const next = Math.max(0, Math.min(maxDur, audio.currentTime + deltaSeconds));
      audio.currentTime = next;
      setCurrentTime(next);
    },
    [duration]
  );

  // Global Keyboard Shortcuts: Space, /, M, J/L (-15s/+15s), ?, Ctrl+ArrowRight/Left
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;

      if (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
        });
        return;
      }

      if (e.ctrlKey && e.key === 'ArrowRight') {
        e.preventDefault();
        mediaCallbacksRef.current.handleNext?.();
        return;
      }

      if (e.ctrlKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        mediaCallbacksRef.current.handlePrev?.();
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        handleSkipBy(-15);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleSkipBy(15);
      } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && currentSong) {
        e.preventDefault();
        setPlayerMode((m) => (m === 'fullscreen' ? 'hidden' : 'fullscreen'));
      } else if (e.key === '?') {
        e.preventDefault();
        setActiveView({ type: 'support' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleSkipBy, setActiveView, currentSong]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;

    if (repeatMode === 'one' && currentSong) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    if (isShuffle && queue.length > 1) {
      let nextIdx = currentIndex;
      while (nextIdx === currentIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
      setCurrentIndex(nextIdx);
      loadAndPlayTrack(queue[nextIdx]);
      return;
    }

    const isLast = currentIndex >= queue.length - 1;
    if (isLast && repeatMode === 'off') {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }

    const nextIdx = (currentIndex + 1) % queue.length;
    setCurrentIndex(nextIdx);
    loadAndPlayTrack(queue[nextIdx]);
  }, [queue, currentIndex, isShuffle, repeatMode, currentSong, loadAndPlayTrack]);

  const handlePrev = useCallback(() => {
    const audio = audioRef.current;
    if (queue.length === 0) return;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      updateMediaSessionPosition({
        duration: audio.duration || duration,
        position: 0,
        playbackRate: audio.playbackRate || 1,
      });
      return;
    }
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    setCurrentIndex(prevIdx);
    loadAndPlayTrack(queue[prevIdx]);
  }, [queue, currentIndex, duration, loadAndPlayTrack]);

  const handlePlaySong = useCallback(
    (song, contextQueue = null) => {
      if (!song) return;
      if (currentSong?.id === song.id && audioRef.current?.src) {
        handleTogglePlay();
        return;
      }

      cacheTracks([song]);
      const sourceQueue =
        contextQueue && contextQueue.length > 0
          ? contextQueue
          : queue.length > 0
          ? queue
          : [song];

      const idxInSource = sourceQueue.findIndex((s) => s.id === song.id);
      if (idxInSource !== -1) {
        setQueue(sourceQueue);
        setCurrentIndex(idxInSource);
      } else {
        const nextQueue = [song, ...sourceQueue];
        setQueue(nextQueue);
        setCurrentIndex(0);
      }

      loadAndPlayTrack(song);
      setPlayerMode('fullscreen'); // ADD THIS LINE TO SET PLAYER MODE ON PLAY
    },
    [currentSong, handleTogglePlay, cacheTracks, queue, loadAndPlayTrack]
  );

  const handlePlayQueue = useCallback(
    (newQueue, startIndex = 0) => {
      if (!newQueue || newQueue.length === 0) return;
      cacheTracks(newQueue);
      setQueue(newQueue);
      setCurrentIndex(startIndex);
      loadAndPlayTrack(newQueue[startIndex]);
    },
    [cacheTracks, loadAndPlayTrack]
  );

  const handlePlayArtist = useCallback(async (artistId) => {
    try {
      const data = await apiRequest(
        `/api/artist?id=${encodeURIComponent(artistId)}`,
        { ttl: 300000 }
      );
      if (data?.songs?.length > 0) {
        handlePlayQueue(data.songs, 0);
      }
    } catch {
      // ignore
    }
  }, [handlePlayQueue]);

  const handleSeek = useCallback((seconds) => {
    const audio = audioRef.current;
    const total =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration;
    const clamped =
      total > 0 ? Math.max(0, Math.min(total, seconds)) : Math.max(0, seconds);
    setCurrentTime(clamped);
    if (audio && Number.isFinite(clamped)) {
      if (typeof audio.fastSeek === 'function' && total > 0 && Math.abs(audio.currentTime - clamped) > 5) {
        try {
          audio.currentTime = clamped;
        } catch {
          audio.fastSeek(clamped);
        }
      } else {
        audio.currentTime = clamped;
      }
      updateMediaSessionPosition({
        duration: total,
        position: clamped,
        playbackRate: audio.playbackRate || 1,
      });
    }
  }, [duration]);

  // Queue management
  const handleQueueRemove = (songId) => {
    const index = queue.findIndex((s) => s.id === songId);
    if (index === -1) return;
    const newQueue = queue.filter((s) => s.id !== songId);
    setQueue(newQueue);
    if (index < currentIndex) {
      setCurrentIndex(currentIndex - 1);
    } else if (index === currentIndex) {
      setCurrentIndex(Math.min(currentIndex, newQueue.length - 1));
    }
  };

  const handleAddToQueue = useCallback((song) => {
    if (!song?.id) return;
    cacheTracks([song]);
    setQueue((prev) => [...prev, song]);
    showToast(`Added "${song.title}" to queue`);
  }, [cacheTracks, showToast]);

  const handlePlayNext = useCallback((song) => {
    if (!song?.id) return;
    cacheTracks([song]);
    setQueue((prev) => {
      const insertAt = Math.min(prev.length, currentIndex + 1);
      return [...prev.slice(0, insertAt), song, ...prev.slice(insertAt)];
    });
    showToast(`Playing "${song.title}" next`);
  }, [cacheTracks, currentIndex, showToast]);

  // Play a specific Up Next song from the fullscreen page
  const handlePlayUpNext = (song) => {
    if (!song?.id) return;
    const index = queue.findIndex((s) => s.id === song.id);
    if (index >= 0) {
      setCurrentIndex(index);
      loadAndPlayTrack(queue[index]);
    }
  };

  // Sleep timer
  const startSleepTimer = (minutes) => {
    if (minutes === 'custom') {
      setSleepTimer(Date.now() + 60 * 60 * 1000);
      setSleepTimerRemaining(60 * 60);
      showToast('Sleep timer set for 60 minutes');
    } else {
      const totalSeconds = minutes * 60;
      setSleepTimer(Date.now() + totalSeconds * 1000);
      setSleepTimerRemaining(totalSeconds);
      showToast(`Sleep timer set for ${minutes} minutes`);
    }
  };

  const cancelSleepTimer = () => {
    setSleepTimer(null);
    setSleepTimerRemaining(0);
    if (sleepTimerRef.current) clearInterval(sleepTimerRef.current);
    showToast('Sleep timer canceled');
  };

  // Share
  const openShareSheet = useCallback(
    (type, data) => {
      setShareTarget({ type, data });
      setShareSheetOpen(true);
    },
    []
  );

  // ---- Stable action callbacks so the memoized shell (Sidebar/TopBar/
  // MainContent/Footer/NowPlayingPanel/PlayerBar) can skip re-rendering on
  // playback ticks (currentTime/duration) and other unrelated state changes.
  const openPlaylistModal = useCallback(() => setPlaylistModalOpen(true), []);
  const openMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const toggleSidebarCollapse = useCallback(
    () => setSidebarCollapsed((c) => !c),
    []
  );
  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const openEqualizer = useCallback(() => {
    setEqualizerMounted(true);
    setEqualizerOpen(true);
  }, []);
  const openQueue = useCallback(() => setPlayerMode('fullscreen'), []);
  const openNowPlaying = useCallback(() => setPlayerMode('fullscreen'), []);
  const openLyrics = useCallback(() => setLyricsOpen(true), []);
  const closeNowPlayingPanel = useCallback(
    () => setNowPlayingPanelOpen(false),
    []
  );
  const toggleNowPlayingPanel = useCallback(
    () => setNowPlayingPanelOpen((v) => !v),
    []
  );
  const toggleLyrics = useCallback(() => setLyricsOpen((v) => !v), []);
  const toggleMute = useCallback(() => setIsMuted((m) => !m), []);
  const toggleShuffle = useCallback(() => setIsShuffle((s) => !s), []);
  const openSleepTimer = useCallback(() => setPlayerMode('fullscreen'), []);
  const openTrackShare = useCallback(
    () => openShareSheet('track', currentSong),
    [openShareSheet, currentSong]
  );
  const handleSelectSearchHistory = useCallback(
    (q) => {
      setSearchQuery(q);
      saveSearchQuery(q);
    },
    [saveSearchQuery]
  );
  const handleSelectGenreSearch = useCallback(
    (genre) => {
      setSearchQuery(genre);
      saveSearchQuery(genre);
    },
    [saveSearchQuery]
  );
  const handleRetryPodcast = useCallback(
    () => loadPodcastShow(activeView.id),
    [loadPodcastShow, activeView]
  );
  const handleAudioQualityChange = useCallback(
    (q) => setPrefs((prev) => ({ ...prev, audioQuality: q })),
    []
  );
  const handlePlaybackRateChange = useCallback(
    (rate) => setPrefs((prev) => ({ ...prev, playbackRate: rate })),
    []
  );
  const handleNavigate = useCallback(
    (view) => {
      if (playerModeRef.current === 'fullscreen') {
        triggerIslandMorph();
      }
      setActiveView(view);
      if (view.type !== 'search') {
        setSearchQuery('');
      }
      if (playerMode === 'fullscreen') {
        setPlayerMode('island');
      }
    },
    [setActiveView, triggerIslandMorph, playerMode]
  );

  const handleGoBack = useCallback(() => {
    if (playerMode === 'fullscreen') {
      setPlayerMode('island');
    }
    setNavHistory((prev) => {
      if (prev.index <= 0) return prev;
      const nextIndex = prev.index - 1;
      const target = prev.stack[nextIndex] || { type: 'home' };
      if (target.type !== 'search') {
        setSearchQuery('');
      }
      if (typeof window !== 'undefined') {
        window.history.pushState(target, '', viewToPath(target));
      }
      return { ...prev, index: nextIndex, dir: 'back' };
    });
  }, [playerMode]);

  const handleGoForward = useCallback(() => {
    if (playerMode === 'fullscreen') {
      setPlayerMode('island');
    }
    setNavHistory((prev) => {
      if (prev.index >= prev.stack.length - 1) return prev;
      const nextIndex = prev.index + 1;
      const target = prev.stack[nextIndex] || { type: 'home' };
      if (target.type !== 'search') {
        setSearchQuery('');
      }
      if (typeof window !== 'undefined') {
        window.history.pushState(target, '', viewToPath(target));
      }
      return { ...prev, index: nextIndex, dir: 'forward' };
    });
  }, [playerMode]);

  const handleSelectArtist = useCallback(
    (id) => handleNavigate({ type: 'artist', id }),
    [handleNavigate]
  );
  const handlePlaySongFromPanel = useCallback((s) => handlePlaySong(s), [
    handlePlaySong,
  ]);

  // Keep latest callbacks in refs so Media Session handlers stay bound cleanly
  const mediaCallbacksRef = useRef({});
  useEffect(() => {
    mediaCallbacksRef.current = {
      currentSong,
      duration,
      handleNext,
      handlePrev,
      handleSeek,
      loadAndPlayTrack,
    };
  }, [currentSong, duration, handleNext, handlePrev, handleSeek, loadAndPlayTrack]);

  // Update OS lock-screen / notification metadata when track changes
  useEffect(() => {
    updateMediaSessionMetadata(currentSong);
    if (!currentSong) {
      updateMediaSessionPlaybackState('none');
      return;
    }
    updateMediaSessionPlaybackState(isPlaying ? 'playing' : 'paused');
    const audio = audioRef.current;
    const d =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration || currentSong.duration || 0;
    updateMediaSessionPosition({
      duration: d,
      position: audio?.currentTime || 0,
      playbackRate: audio?.playbackRate || 1,
    });
  }, [currentSong, isPlaying, duration]);

  // Register hardware / headphone / lock-screen Media Session controls
  useEffect(() => {
    return registerMediaSessionHandlers({
      onPlay: async () => {
        const audio = audioRef.current;
        const { currentSong: song, loadAndPlayTrack: load } =
          mediaCallbacksRef.current;
        if (!audio || !song) return;
        if (!audio.getAttribute('src')) {
          load(song);
          return;
        }
        try {
          setAudioError(null);
          await audio.play();
          setIsPlaying(true);
          updateMediaSessionPlaybackState('playing');
        } catch (err) {
          setAudioError(err.message || 'Could not resume audio.');
        }
      },
      onPause: () => {
        const audio = audioRef.current;
        if (audio) audio.pause();
        setIsPlaying(false);
        updateMediaSessionPlaybackState('paused');
      },
      onPreviousTrack: () => {
        mediaCallbacksRef.current.handlePrev();
      },
      onNextTrack: () => {
        mediaCallbacksRef.current.handleNext();
      },
      onSeekTo: (details) => {
        if (!Number.isFinite(details?.seekTime)) return;
        mediaCallbacksRef.current.handleSeek(details.seekTime);
      },
      onSeekBackward: (details) => {
        const audio = audioRef.current;
        const offset = Number.isFinite(details?.seekOffset)
          ? details.seekOffset
          : 10;
        if (!audio) return;
        mediaCallbacksRef.current.handleSeek(
          Math.max(0, audio.currentTime - offset)
        );
      },
      onSeekForward: (details) => {
        const audio = audioRef.current;
        const offset = Number.isFinite(details?.seekOffset)
          ? details.seekOffset
          : 10;
        if (!audio) return;
        const maxDur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : mediaCallbacksRef.current.duration || audio.currentTime + offset;
        mediaCallbacksRef.current.handleSeek(
          Math.min(maxDur, audio.currentTime + offset)
        );
      },
      onStop: () => {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        setIsPlaying(false);
        setCurrentTime(0);
        updateMediaSessionPlaybackState('paused');
      },
    });
  }, []);

  // Ensure background playback continues and OS metadata stays synced
  useEffect(() => {
    const handleVisibilityChange = () => {
      const audio = audioRef.current;
      const { currentSong: song, duration: dur } = mediaCallbacksRef.current;
      if (!song) return;
      updateMediaSessionMetadata(song);
      if (audio) {
        updateMediaSessionPlaybackState(audio.paused ? 'paused' : 'playing');
        const total =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : dur || song.duration || 0;
        updateMediaSessionPosition({
          duration: total,
          position: audio.currentTime || 0,
          playbackRate: audio.playbackRate || 1,
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleVolumeChange = useCallback(
    (val) => {
      setVolume(val);
      if (val > 0 && isMuted) {
        setIsMuted(false);
      }
    },
    [isMuted]
  );

  const handleToggleLike = useCallback(
    (songOrId) => {
      const songObj = typeof songOrId === 'object' ? songOrId : trackMap[songOrId];
      const id = typeof songOrId === 'object' ? songOrId?.id : songOrId;
      if (!id) return;
      if (songObj) cacheTracks([songObj]);

      const currentlyLiked = likedIds.includes(id);
      const userId = user?.id;
      const applyChange = () => {
        setLikedIds((prev) =>
          currentlyLiked ? prev.filter((x) => x !== id) : [id, ...prev.filter((x) => x !== id)]
        );
        showToast(currentlyLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
      };

      if (!userId) {
        applyChange();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyChange,
        persist: () =>
          currentlyLiked
            ? removeLikedSong(userId, id)
            : addLikedSong(userId, songObj || { id, title: 'Unknown Track' }),
        rollback: () => {
          setLikedIds((prev) =>
            currentlyLiked
              ? prev.includes(id)
                ? prev
                : [id, ...prev]
              : prev.filter((x) => x !== id)
          );
        },
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [trackMap, cacheTracks, likedIds, showToast, user, formatSyncError]
  );

  const handleCreatePlaylist = ({ name, description, accent }) => {
    const tempId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `pl-${Date.now()}`;
    const newPlaylist = {
      id: tempId,
      name,
      description,
      accent,
      songIds: [],
    };
    const userId = user?.id;
    const applyCreate = () => {
      setPlaylists((prev) => [...prev, newPlaylist]);
      setActiveView({ type: 'playlist', id: newPlaylist.id });
      setSearchQuery('');
      showToast(`Created playlist "${name}"`);
    };

    if (!userId) {
      applyCreate();
      return;
    }

    let savedPlaylist = null;
    setSyncStatus('syncing');
    runOptimisticMutation({
      applyOptimistic: applyCreate,
      persist: async () => {
        savedPlaylist = await createCloudPlaylist(userId, newPlaylist);
      },
      rollback: () => {
        setPlaylists((prev) => prev.filter((pl) => pl.id !== tempId));
        setActiveView((v) =>
          v.type === 'playlist' && v.id === tempId ? { type: 'library' } : v
        );
      },
      isStale: () => activeUserIdRef.current !== userId,
      onSuccess: () => {
        if (savedPlaylist && savedPlaylist.id !== tempId) {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === tempId ? { ...savedPlaylist, songIds: pl.songIds } : pl
            )
          );
          setActiveView((v) =>
            v.type === 'playlist' && v.id === tempId
              ? { type: 'playlist', id: savedPlaylist.id }
              : v
          );
        }
        setSyncStatus('synced');
        setSyncError(null);
      },
      onError: (err) => {
        setSyncStatus('error');
        setSyncError(formatSyncError(err));
      },
    }).catch(() => {});
  };

  const handleAddToPlaylist = useCallback(
    (playlistId, songOrId) => {
      const songObj = typeof songOrId === 'object' ? songOrId : trackMap[songOrId];
      const songId = typeof songOrId === 'object' ? songOrId?.id : songOrId;
      if (!songId) return;
      if (songObj) cacheTracks([songObj]);
      const playlist = playlists.find((pl) => pl.id === playlistId);
      if (!playlist) return;
      const alreadyPresent = playlist.songIds.includes(songId);
      const position = playlist.songIds.length;
      const userId = user?.id;

      const applyAdd = () => {
        if (!alreadyPresent) {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === playlistId && !pl.songIds.includes(songId)
                ? { ...pl, songIds: [...pl.songIds, songId] }
                : pl
            )
          );
        }
        showToast(alreadyPresent ? 'Track already in playlist' : 'Added track to playlist');
      };

      if (!userId || alreadyPresent) {
        applyAdd();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyAdd,
        persist: () =>
          addSongToCloudPlaylist(
            userId,
            playlistId,
            songObj || { id: songId, title: 'Unknown Track' },
            position
          ),
        rollback: () => {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === playlistId
                ? { ...pl, songIds: pl.songIds.filter((id) => id !== songId) }
                : pl
            )
          );
        },
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [trackMap, cacheTracks, playlists, showToast, user, formatSyncError]
  );

  const handleRemoveFromPlaylist = useCallback(
    (playlistId, songId) => {
      const targetPlaylist = playlists.find((pl) => pl.id === playlistId);
      const removedIdx = targetPlaylist ? targetPlaylist.songIds.indexOf(songId) : -1;
      if (removedIdx === -1) return;
      const removedSong = trackMap[songId];
      const userId = user?.id;

      const restoreSong = () => {
        setPlaylists((prev) =>
          prev.map((pl) => {
            if (pl.id !== playlistId || pl.songIds.includes(songId)) return pl;
            const nextIds = [...pl.songIds];
            const insertAt = Math.min(removedIdx, nextIds.length);
            nextIds.splice(insertAt, 0, songId);
            return { ...pl, songIds: nextIds };
          })
        );
      };

      const applyRemove = () => {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === playlistId
              ? { ...pl, songIds: pl.songIds.filter((id) => id !== songId) }
              : pl
          )
        );
        showToast('Removed track from playlist', {
          actionLabel: 'Undo',
          duration: 5000,
          onAction: () => {
            if (!userId || !removedSong) {
              restoreSong();
              return;
            }
            setSyncStatus('syncing');
            runOptimisticMutation({
              applyOptimistic: restoreSong,
              persist: () =>
                addSongToCloudPlaylist(userId, playlistId, removedSong, Math.max(0, removedIdx)),
              rollback: () => {
                setPlaylists((prev) =>
                  prev.map((pl) =>
                    pl.id === playlistId
                      ? { ...pl, songIds: pl.songIds.filter((id) => id !== songId) }
                      : pl
                  )
                );
              },
              isStale: () => activeUserIdRef.current !== userId,
              onSuccess: () => {
                setSyncStatus('synced');
                setSyncError(null);
              },
              onError: (err) => {
                setSyncStatus('error');
                setSyncError(formatSyncError(err));
              },
            }).catch(() => {});
          },
        });
      };

      if (!userId) {
        applyRemove();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyRemove,
        persist: () => removeSongFromCloudPlaylist(userId, playlistId, songId),
        rollback: restoreSong,
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [playlists, trackMap, showToast, user, formatSyncError]
  );

  const handleUpdatePlaylist = useCallback(
    (playlistId, updates) => {
      const existing = playlists.find((pl) => pl.id === playlistId);
      if (!existing) return;
      const previousFields = {
        name: existing.name,
        description: existing.description,
        accent: existing.accent,
      };
      const userId = user?.id;

      const applyUpdate = () => {
        setPlaylists((prev) =>
          prev.map((pl) => (pl.id === playlistId ? { ...pl, ...updates } : pl))
        );
        showToast('Playlist updated');
      };

      if (!userId) {
        applyUpdate();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyUpdate,
        persist: () => updateCloudPlaylist(userId, playlistId, updates),
        rollback: () => {
          setPlaylists((prev) =>
            prev.map((pl) => (pl.id === playlistId ? { ...pl, ...previousFields } : pl))
          );
        },
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [playlists, showToast, user, formatSyncError]
  );

  const handleReorderPlaylistTrack = useCallback(
    (playlistId, fromIdx, toIdx) => {
      const playlist = playlists.find((pl) => pl.id === playlistId);
      if (!playlist) return;
      const previousSongIds = playlist.songIds;
      const nextIds = moveItem(previousSongIds, fromIdx, toIdx);
      if (nextIds === previousSongIds) return;
      const userId = user?.id;

      const applyReorder = () => {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === playlistId ? { ...pl, songIds: nextIds } : pl
          )
        );
        showToast('Playlist reordered');
      };

      if (!userId) {
        applyReorder();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyReorder,
        persist: () => reorderCloudPlaylistSongs(userId, playlistId, nextIds, trackMap),
        rollback: () => {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === playlistId ? { ...pl, songIds: previousSongIds } : pl
            )
          );
        },
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [playlists, showToast, user, trackMap, formatSyncError]
  );

  const handleToggleFollowArtist = useCallback(
    (artist) => {
      if (!artist?.id) return;
      setFollowedArtistIds((prev) => {
        const exists = prev.includes(artist.id);
        showToast(exists ? `Unfollowed ${artist.name} on this device` : `Following ${artist.name} on this device`);
        return exists ? prev.filter((id) => id !== artist.id) : [artist.id, ...prev];
      });
    },
    [showToast]
  );

  const handleToggleSaveEpisode = useCallback(
    (episode) => {
      if (!episode?.id) return;
      setSavedEpisodes((prev) => {
        const exists = prev.some((e) => e.id === episode.id);
        showToast(exists ? 'Removed from Your Episodes on this device' : 'Saved to Your Episodes on this device');
        return exists ? prev.filter((e) => e.id !== episode.id) : [episode, ...prev];
      });
    },
    [showToast]
  );

  const handleCyclePlaybackRate = () => {
    const rates = [1, 1.25, 1.5, 2];
    setPrefs((prev) => {
      const idx = rates.indexOf(prev.playbackRate || 1);
      const nextRate = rates[(idx + 1) % rates.length];
      showToast(`Playback speed: ${nextRate}x`);
      return { ...prev, playbackRate: nextRate };
    });
  };

  const handleResetLocalCache = useCallback(() => {
    setSearchHistory([]);
    setRecentlyPlayed([]);
    setEpisodeProgress({});
    try {
      localStorage.removeItem(STORAGE_KEYS.SEARCH_HISTORY);
      localStorage.removeItem(STORAGE_KEYS.RECENTLY_PLAYED);
      localStorage.removeItem(STORAGE_KEYS.EPISODE_PROGRESS);
    } catch {}
    showToast('Local cache cleared');
  }, [showToast]);

  const handleDeletePlaylist = useCallback(
    (playlistId) => {
      const removedIndex = playlists.findIndex((pl) => pl.id === playlistId);
      if (removedIndex === -1) return;
      const removed = playlists[removedIndex];
      const userId = user?.id;

      const applyDelete = () => {
        setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
        showToast(removed ? `Deleted "${removed.name}"` : 'Playlist deleted');
      };

      if (!userId) {
        applyDelete();
        return;
      }

      setSyncStatus('syncing');
      runOptimisticMutation({
        applyOptimistic: applyDelete,
        persist: () => deleteCloudPlaylist(userId, playlistId),
        rollback: () => {
          setPlaylists((prev) => {
            if (prev.some((pl) => pl.id === playlistId)) return prev;
            const next = [...prev];
            next.splice(Math.min(removedIndex, next.length), 0, removed);
            return next;
          });
        },
        isStale: () => activeUserIdRef.current !== userId,
        onSuccess: () => {
          setSyncStatus('synced');
          setSyncError(null);
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        },
      }).catch(() => {});
    },
    [playlists, showToast, user, formatSyncError]
  );

  const handleCycleRepeat = useCallback(() => {
    setRepeatMode((prev) =>
      prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
    );
  }, []);

  const handleOnboardingComplete = (prefs) => {
    setOnboardingOpen(false);
    // Apply theme preference
    document.documentElement.setAttribute('data-theme', prefs.theme);
  };

return (
    <div className="h-dvh w-full max-w-full bg-[#121212] text-white flex flex-col overflow-hidden overflow-x-clip">
      <div className="sr-only" aria-live="polite">
        {authAnnouncement}
      </div>

      {!isOnline && (
        <div
          role="status"
          className="z-30 flex items-center justify-center gap-2 bg-[#242424] border-b border-white/10 px-4 py-1.5 text-xs text-[#E5E5E5]"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#F0D24A] shrink-0" />
          <span>You are offline — cached home feed, playlists, and liked songs remain available.</span>
        </div>
      )}

      {syncError && (
        <div
          role="status"
          className="z-30 flex items-center gap-2 bg-[#2A1A1A] border-b border-[#FF4D4D]/40 px-4 py-2 text-xs text-white"
        >
          <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0" />
          <span className="flex-1 break-words">{syncError}</span>
          <button
            type="button"
            onClick={retrySync}
            className="font-semibold text-[#1ED760] hover:underline cursor-pointer"
          >
            Retry sync
          </button>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            aria-label="Dismiss sync error"
            className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden Audio-Only HTML5 Element */}
      <audio
        ref={audioRef}
        preload="auto"
        playsInline
        referrerPolicy="no-referrer"
        x-webkit-airplay="allow"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          const now = Date.now();
          if (currentSong?.type === 'episode' && now - lastEpisodeSaveRef.current >= 5000) {
            lastEpisodeSaveRef.current = now;
            setEpisodeProgress((prev) => ({
              ...prev,
              [currentSong.id]: Math.floor(el.currentTime),
            }));
          }
          if (now - lastMediaPosSyncRef.current >= 1000) {
            lastMediaPosSyncRef.current = now;
            updateMediaSessionPosition({
              duration: el.duration,
              position: el.currentTime,
              playbackRate: el.playbackRate || 1,
            });
          }
        }}
        onSeeked={(e) => {
          const el = e.currentTarget;
          updateMediaSessionPosition({
            duration: el.duration,
            position: el.currentTime,
            playbackRate: el.playbackRate || 1,
          });
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          const d = el.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
            updateMediaSessionPosition({
              duration: d,
              position: el.currentTime || 0,
              playbackRate: el.playbackRate || 1,
            });
            if (currentSong) {
              cacheTracks([{ ...currentSong, duration: Math.round(d) }]);
            }
          }
        }}
        onEnded={handleNext}
        onPlay={() => {
          // Wait for onPlaying before clearing watchdog or showing playing state
        }}
        onPlaying={() => {
          if (playbackWatchdogRef.current) {
            clearTimeout(playbackWatchdogRef.current);
            playbackWatchdogRef.current = null;
          }
          setIsLoadingAudio(false);
          setIsPlaying(true);
          updateMediaSessionPlaybackState('playing');
          const el = audioRef.current;
          if (el) {
            updateMediaSessionPosition({
              duration: el.duration,
              position: el.currentTime || 0,
              playbackRate: el.playbackRate || 1,
            });
          }
        }}
        onPause={() => {
          setIsPlaying(false);
          updateMediaSessionPlaybackState('paused');
          const el = audioRef.current;
          if (el) {
            updateMediaSessionPosition({
              duration: el.duration,
              position: el.currentTime || 0,
              playbackRate: el.playbackRate || 1,
            });
          }
        }}
        onError={(e) => {
          const el = e.currentTarget;
          const currentSrc = el.getAttribute('src');
          if (!currentSrc) return;
          const attempt = playbackAttemptRef.current;
          if (
            attempt &&
            attempt.reqId === playRequestIdRef.current &&
            attempt.isDirect &&
            !attempt.fellBack &&
            attempt.song?.type !== 'episode'
          ) {
            if (attempt.awaitingPlay) {
              // Let loadAndPlayTrack's catch block handle the fallback cleanly.
              return;
            }
            attempt.fellBack = true;
            attempt.isDirect = false;
            attempt.gen = (attempt.gen || 0) + 1;
            const myGen = attempt.gen;
            if (playbackWatchdogRef.current) {
              clearTimeout(playbackWatchdogRef.current);
              playbackWatchdogRef.current = null;
            }
            const resumeTime = el.currentTime || 0;
            const proxyUrl = fallbackAudioUrl(attempt.song.id);
            console.warn('[VibeStream] Direct audio stream errored, falling back to /api/audio');
            setIsLoadingAudio(true);
            setAudioError(null);
            try {
              el.pause();
              el.removeAttribute('src');
              el.load();
            } catch {}
            window.setTimeout(() => {
              if (
                attempt.reqId !== playRequestIdRef.current ||
                attempt.gen !== myGen
              ) {
                return;
              }
              el.setAttribute('src', proxyUrl);
              el.load();
              if (resumeTime > 2) {
                try {
                  el.currentTime = resumeTime;
                } catch {}
              }
              el.play().catch((err) => {
                if (
                  attempt.reqId !== playRequestIdRef.current ||
                  attempt.gen !== myGen
                ) {
                  return;
                }
                setIsLoadingAudio(false);
                setIsPlaying(false);
                setAudioError(err?.message || 'Failed to play the audio stream from /api/audio.');
              });
            }, 0);
            return;
          }
          const code = el.error?.code;
          const messages = {
            1: 'Audio playback was aborted before completing.',
            2: 'Network error while downloading the audio stream.',
            3: 'Audio decode error — the extracted stream may be corrupted.',
            4: 'Audio format or source is not supported or server returned an error.',
          };
          let host = 'unknown';
          try {
            host = new URL(currentSrc).hostname;
          } catch {}
          const label = attempt?.fellBack
            ? 'render-fallback'
            : attempt?.sourceLabel || 'audio';
          setIsLoadingAudio(false);
          setIsPlaying(false);
          setAudioError(
            `[${label} | host=${host} | rs=${el.readyState} ns=${el.networkState}] ${
              (code && messages[code]) ||
              el.error?.message ||
              'Failed to play the audio stream.'
            }`
          );
        }}
      />

      {/* Main 3-Column Shell: Collapsible Sidebar + Center View + Right Now Playing Panel */}
      <div className="flex flex-1 min-h-0 pb-[160px] md:pb-[92px]">
        <MemoSidebar
          activeView={activeView}
          onNavigate={handleNavigate}
          playlists={playlists}
          likedCount={likedIds.length}
          savedEpisodesCount={savedEpisodes.length}
          onCreatePlaylist={openPlaylistModal}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={closeMobileMenu}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
        />

        {/* Center Content Panel */}
        <main className="flex-1 min-w-0 md:p-2 h-full flex flex-col">
          <div
            className="flex-1 bg-[#121212] md:rounded-md md:border md:border-[#7C7C7C]/20 overflow-y-auto flex flex-col"
            style={{ scrollbarGutter: 'stable' }}
          >
            <MemoTopBar
              searchQuery={searchQuery}
              searchInputRef={searchInputRef}
              onSearchChange={setSearchQuery}
              onSubmitSearch={saveSearchQuery}
              searchHistory={searchHistory}
              onSelectSearchHistory={handleSelectSearchHistory}
              onRemoveSearchHistory={removeSearchHistoryItem}
              onClearSearchHistory={clearSearchHistory}
              activeView={activeView}
              onNavigate={handleNavigate}
              canGoBack={canGoBack}
              canGoForward={canGoForward}
              onGoBack={handleGoBack}
              onGoForward={handleGoForward}
              onOpenMobileMenu={openMobileMenu}
              onCreatePlaylist={openPlaylistModal}
              user={user}
              syncStatus={syncStatus}
              syncError={syncError}
              onOpenAuth={openAuthModal}
              onSignOut={handleSignOut}
              onOpenQueue={openQueue}
              onOpenEqualizer={openEqualizer}
               onOpenNowPlaying={openNowPlaying}
              onOpenShare={openTrackShare}
              queueLength={queue.length}
              sleepTimerActive={!!sleepTimer}
            />

            {/* Cloud Sync Error Banner */}
            {syncError && (
              <div
                role="alert"
                className="mx-4 sm:mx-6 mt-3 rounded-md bg-[#1C1C1C] border border-[#FF4D4D] p-3.5 text-white flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-label-sm font-label text-white">
                    Cloud sync error
                  </p>
                  <p className="text-body-sm text-[#B3B3B3] mt-0.5 break-words">
                    {syncError}
                  </p>
                  {user && (
                    <button
                      type="button"
                      onClick={() => syncFromCloud(user, false)}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#242424] hover:bg-[#242424]/80 text-white border border-[#FF4D4D]/60 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry sync</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSyncError(null)}
                  aria-label="Dismiss sync error"
                  className="p-1 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#242424] shrink-0 cursor-pointer btn-lift btn-press btn-focus"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div
              key={`${activeView.type}-${activeView.id || ''}-${activeView.slug || ''}-${activeView.page || ''}`}
              className={`flex-1 ${
                navHistory.dir === 'back'
                  ? 'view-slide-back'
                  : navHistory.dir === 'forward'
                    ? 'view-slide-forward'
                    : ''
              }`}
            >
              {activeView.type === 'notfound' ? (
                <LazySuspense fallback={<LazyChunkSpinner />}>
                  <NotFound onNavigate={handleNavigate} />
                </LazySuspense>
              ) : (
                <MemoMainContent
                  trendingSongs={trendingSongs}
                  popularArtists={popularArtists}
                  popularPodcasts={popularPodcasts}
                  recentlyPlayed={recentlyPlayed}
                  homeLoading={homeLoading}
                  homeError={homeError}
                  onRetryHome={loadHome}
                  searchResults={searchResults}
                  searchLoading={searchLoading}
                  searchError={searchError}
                  artistDetail={artistDetail}
                  artistLoading={artistLoading}
                  podcastDetail={podcastDetail}
                  podcastLoading={podcastLoading}
                  podcastError={podcastError}
                  onRetryPodcast={handleRetryPodcast}
                  trackMap={trackMap}
                  playlists={playlists}
                  likedIds={likedIds}
                  likedSet={likedSet}
                  followedArtistIds={followedArtistIds}
                  savedEpisodes={savedEpisodes}
                  episodeProgress={episodeProgress}
                  activeView={activeView}
                  searchQuery={searchQuery}
                  currentSong={currentSong}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  user={user}
                  syncStatus={syncStatus}
                  isOnline={isOnline}
                  audioQuality={prefs.audioQuality}
                  playbackRate={prefs.playbackRate || 1}
                  onAudioQualityChange={handleAudioQualityChange}
                  onPlaybackRateChange={handlePlaybackRateChange}
                  onOpenAuth={openAuthModal}
                  onSignOut={handleSignOut}
                  onOpenEqualizer={openEqualizer}
                  onResetLocalCache={handleResetLocalCache}
                  onNavigate={handleNavigate}
                  onGoBack={handleGoBack}
                  onPlayToggle={handlePlaySong}
                  onPlayQueue={handlePlayQueue}
                  onPlayArtist={handlePlayArtist}
                  onToggleLike={handleToggleLike}
                  onToggleFollowArtist={handleToggleFollowArtist}
                  onToggleSaveEpisode={handleToggleSaveEpisode}
                  onAddToPlaylist={handleAddToPlaylist}
                  onRemoveFromPlaylist={handleRemoveFromPlaylist}
                  onUpdatePlaylist={handleUpdatePlaylist}
                  onReorderPlaylistTrack={handleReorderPlaylistTrack}
                  onDeletePlaylist={handleDeletePlaylist}
                  onCreatePlaylist={openPlaylistModal}
                  onSelectGenreSearch={handleSelectGenreSearch}
                  onAddToQueue={handleAddToQueue}
                  onPlayNext={handlePlayNext}
                />
              )}
            </div>

            {/* Footer inside scrollable pane so it is reachable above PlayerBar */}
            <MemoFooter onNavigate={handleNavigate} />
          </div>
        </main>

        {/* Right Now Playing Sidebar Panel (Desktop) */}
        {nowPlayingPanelOpen && (
          <React.Suspense fallback={null}>
            <NowPlayingPanel
              isOpen={nowPlayingPanelOpen}
              onClose={closeNowPlayingPanel}
              currentSong={currentSong}
              nextSong={queue.length > 1 ? queue[(currentIndex + 1) % queue.length] : null}
              isPlaying={isPlaying}
              isLiked={currentSong ? likedSet.has(currentSong.id) : false}
              artistInfo={
                currentSong
                  ? popularArtists.find((a) => a.id === currentSong.artistId) || null
                  : null
              }
              onTogglePlay={handleTogglePlay}
              onToggleLike={handleToggleLike}
              onSelectArtist={handleSelectArtist}
              onPlaySong={handlePlaySongFromPanel}
              onOpenQueue={openQueue}
              onOpenLyrics={openLyrics}
            />
          </React.Suspense>
        )}
      </div>

      {/* Subtle Action Toast (Add to Queue / Play Next / 5s Undo, interruptible) */}
      {toastMsg && (
        <div
          key={toastMsg.id}
          role="status"
          className="fixed bottom-[156px] md:bottom-[104px] left-1/2 -translate-x-1/2 z-50 pl-4 pr-2.5 py-2 rounded-full bg-[#242424] text-white border border-[#1ED760]/40 text-xs font-semibold flex items-center gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-fade-in max-w-[calc(100vw-24px)]"
        >
          <span className="w-2 h-2 rounded-full bg-[#1ED760] shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMsg.text}</span>
          {toastMsg.actionLabel && (
            <button
              type="button"
              onClick={() => {
                toastMsg.onAction?.();
                setToastMsg(null);
                if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#1ED760] text-[#000000] text-[11px] font-bold hover:opacity-90 cursor-pointer shrink-0 btn-press btn-focus"
            >
              {toastMsg.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setToastMsg(null);
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            }}
            aria-label="Dismiss notification"
            className="p-1 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer shrink-0 btn-press btn-focus"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Playback Error Banner */}
      {audioError && (
        <div
          role="alert"
          className="fixed bottom-[144px] md:bottom-[98px] left-3 right-3 md:left-auto md:right-4 md:w-[440px] z-50 rounded-md bg-[#1C1C1C] border border-[#FF4D4D] p-3.5 text-white flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-label-sm font-label text-white">
              Playback failed{currentSong ? ` — ${currentSong.title}` : ''}
            </p>
            <p className="text-body-sm text-[#B3B3B3] mt-0.5 break-words">
              {audioError}
            </p>
            {currentSong && (
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadAndPlayTrack(currentSong)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#242424] hover:bg-[#242424]/80 text-white border border-[#FF4D4D]/60 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
                {queue.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAudioError(null);
                      handleNext();
                    }}
                    className="inline-flex items-center text-xs font-bold px-3 py-1 rounded-full bg-[#242424] hover:bg-[#242424]/80 text-white border border-white/15 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <span>Skip to next</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAudioError(null)}
            aria-label="Dismiss playback error"
            className="p-1 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#242424] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fixed Bottom Player Bar */}
      <MemoPlayerBar
        currentSong={currentSong}
        isPlaying={isPlaying}
        isLoadingAudio={isLoadingAudio}
        audioError={audioError}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        playbackRate={prefs.playbackRate || 1}
        isLiked={currentSong ? likedSet.has(currentSong.id) : false}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onSkipBy={handleSkipBy}
        onCyclePlaybackRate={handleCyclePlaybackRate}
        onVolumeChange={handleVolumeChange}
        onToggleMute={toggleMute}
        onToggleShuffle={toggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onToggleLike={handleToggleLike}
        onSelectArtist={handleSelectArtist}
        onOpenQueue={openQueue}
        onOpenEqualizer={openEqualizer}
         onOpenNowPlaying={openNowPlaying}
        onToggleNowPlayingPanel={toggleNowPlayingPanel}
        nowPlayingPanelOpen={nowPlayingPanelOpen}
        onToggleLyrics={toggleLyrics}
        lyricsOpen={lyricsOpen}
        onOpenShare={openTrackShare}
        onOpenSleepTimer={openSleepTimer}
        queueLength={queue.length}
        sleepTimerActive={!!sleepTimer}
        sleepTimerRemaining={sleepTimerRemaining}
      />

      {/* Modals & Panels (mounted on demand so lazy chunks only load when opened) */}
      {playlistModalOpen && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <PlaylistModal
            isOpen={playlistModalOpen}
            onClose={() => setPlaylistModalOpen(false)}
            onCreate={handleCreatePlaylist}
          />
        </LazySuspense>
      )}

      {authModalOpen && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onAuthenticated={handleAuthenticated}
          />
        </LazySuspense>
      )}

      {lyricsOpen && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <LyricsPanel
            isOpen={lyricsOpen}
            onClose={() => setLyricsOpen(false)}
            currentSong={currentSong}
            currentTime={currentTime}
            onSeek={handleSeek}
          />
        </LazySuspense>
      )}

      {equalizerMounted && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <EqualizerPanel
            isOpen={equalizerOpen}
            onClose={() => setEqualizerOpen(false)}
            audioRef={audioRef}
          />
        </LazySuspense>
      )}

      {(playerMode === 'island' || isMorphing) && currentSong && (
        <LazySuspense fallback={null}>
          <DynamicIsland
            currentSong={currentSong}
            isPlaying={isPlaying}
            morphHidden={isMorphing && !islandVisible}
            skipEnterAnimation={isMorphing || islandVisible}
            onTogglePlay={handleTogglePlay}
            onExpand={() => {
              if (morphTimeoutRef.current) clearTimeout(morphTimeoutRef.current);
              if (islandRevealRef.current) clearTimeout(islandRevealRef.current);
              setIsMorphing(false);
              setIslandVisible(false);
              setPlayerMode('fullscreen');
            }}
            onClose={() => {
              if (morphTimeoutRef.current) clearTimeout(morphTimeoutRef.current);
              if (islandRevealRef.current) clearTimeout(islandRevealRef.current);
              setIsMorphing(false);
              setIslandVisible(false);
              setPlayerMode('hidden');
            }}
          />
        </LazySuspense>
      )}

      {playerMode === 'fullscreen' && currentSong && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <NowPlayingFullscreen
            isOpen={playerMode === 'fullscreen'}
            isCollapsing={isMorphing}
            onClose={() => {
              if (morphTimeoutRef.current) clearTimeout(morphTimeoutRef.current);
              if (islandRevealRef.current) clearTimeout(islandRevealRef.current);
              setIsMorphing(false);
              setIslandVisible(false);
              setPlayerMode('hidden');
            }}
            onCollapse={triggerIslandMorph}
            currentSong={currentSong}
            isPlaying={isPlaying}
            isLoadingAudio={isLoadingAudio}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            isShuffle={isShuffle}
            repeatMode={repeatMode}
            isLiked={currentSong ? likedIds.includes(currentSong.id) : false}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={handleSeek}
            onVolumeChange={handleVolumeChange}
            onToggleMute={() => setIsMuted((m) => !m)}
            onToggleShuffle={() => setIsShuffle((s) => !s)}
            onCycleRepeat={handleCycleRepeat}
            onToggleLike={handleToggleLike}
            upNext={queue.slice(currentIndex + 1)}
            onPlayUpNext={handlePlayUpNext}
            onRemoveUpNext={(song) => handleQueueRemove(song.id)}
            sleepTimerActive={!!sleepTimer}
            sleepTimerRemaining={sleepTimerRemaining}
            onStartSleepTimer={startSleepTimer}
            onCancelSleepTimer={cancelSleepTimer}
            onSelectArtist={(id) => handleNavigate({ type: 'artist', id })}
            onOpenEqualizer={() => { setPlayerMode('island'); openEqualizer(); }}
            onShare={() => { setPlayerMode('island'); openShareSheet('track', currentSong); }}
          />
        </LazySuspense>
      )}

      {shareSheetOpen && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <ShareSheet
            isOpen={shareSheetOpen}
            onClose={() => setShareSheetOpen(false)}
            track={shareTarget.type === 'track' ? shareTarget.data : null}
            playlist={shareTarget.type === 'playlist' ? shareTarget.data : null}
            artist={shareTarget.type === 'artist' ? shareTarget.data : null}
            type={shareTarget.type}
            onToggleLike={handleToggleLike}
            isLiked={shareTarget.type === 'track' && shareTarget.data?.id ? likedIds.includes(shareTarget.data.id) : false}
            playlists={playlists}
            onAddToPlaylist={(playlistId, song) => handleAddToPlaylist(playlistId, song)}
            onOpenArtist={(id) => { setShareSheetOpen(false); handleNavigate({ type: 'artist', id }); }}
            onNotify={showToast}
          />
        </LazySuspense>
      )}

      {onboardingOpen && (
        <LazySuspense fallback={<LazyChunkSpinner />}>
          <OnboardingModal
            isOpen={onboardingOpen}
            onComplete={handleOnboardingComplete}
            onSkip={() => setOnboardingOpen(false)}
          />
        </LazySuspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}



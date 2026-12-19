import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import { INITIAL_PLAYLISTS } from './data/musicData';
import { supabase } from './lib/supabase';
import { apiUrl } from './lib/api';
import {
  fetchUserLibrary,
  mergeGuestDataIntoCloud,
  addLikedSong,
  removeLikedSong,
  createCloudPlaylist,
  deleteCloudPlaylist,
  addSongToCloudPlaylist,
  removeSongFromCloudPlaylist,
  formatSupabaseError,
} from './lib/cloudSync';
import {
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPosition,
  registerMediaSessionHandlers,
} from './lib/mediaSession';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import MainContent from './components/MainContent';
import PlayerBar from './components/PlayerBar';
import PlaylistModal from './components/PlaylistModal';
import AuthModal from './components/AuthModal';

const STORAGE_KEYS = {
  LIKED: 'vibestream_liked_songs_v2',
  PLAYLISTS: 'vibestream_playlists_v2',
  TRACKS: 'vibestream_tracks_cache_v2',
  SEARCH_HISTORY: 'vibestream_search_history_v1',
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

export default function App() {
  const [activeView, setActiveView] = useState({ type: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState(() =>
    readStorage(STORAGE_KEYS.SEARCH_HISTORY, [])
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Supabase Auth & Cloud Sync state
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [syncError, setSyncError] = useState(null);
  const activeUserIdRef = useRef(null);

  // Live catalog state from YouTube Music API
  const [trendingSongs, setTrendingSongs] = useState([]);
  const [popularArtists, setPopularArtists] = useState([]);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState(null);

  const [searchResults, setSearchResults] = useState({ songs: [], artists: [] });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const [artistDetail, setArtistDetail] = useState(null);
  const [artistLoading, setArtistLoading] = useState(false);

  // Persisted user data & track metadata dictionary
  const [trackMap, setTrackMap] = useState(() => readStorage(STORAGE_KEYS.TRACKS, {}));
  const [likedIds, setLikedIds] = useState(() => readStorage(STORAGE_KEYS.LIKED, []));
  const [playlists, setPlaylists] = useState(() =>
    readStorage(STORAGE_KEYS.PLAYLISTS, INITIAL_PLAYLISTS)
  );

  // Live HTML5 <audio> playback state
  const audioRef = useRef(null);
  const playRequestIdRef = useRef(0);
  const lastMediaPosSyncRef = useRef(0);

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
  const [repeatMode, setRepeatMode] = useState('all'); // 'off' | 'all' | 'one'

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

  // Persist user collections to localStorage when browsing as a guest
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.LIKED, JSON.stringify(likedIds));
    } catch {
      // ignore
    }
  }, [likedIds, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(playlists));
    } catch {
      // ignore
    }
  }, [playlists, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.TRACKS, JSON.stringify(trackMap));
    } catch {
      // ignore
    }
  }, [trackMap, user]);

  // Persist recent search history locally for all users
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.SEARCH_HISTORY,
        JSON.stringify(searchHistory)
      );
    } catch {
      // ignore
    }
  }, [searchHistory]);

  const saveSearchQuery = useCallback((rawQuery) => {
    const q = (rawQuery || '').trim();
    if (!q) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter(
        (item) => item.toLowerCase() !== q.toLowerCase()
      );
      return [q, ...filtered].slice(0, MAX_SEARCH_HISTORY);
    });
  }, []);

  const removeSearchHistoryItem = useCallback((target) => {
    setSearchHistory((prev) =>
      prev.filter((item) => item.toLowerCase() !== target.toLowerCase())
    );
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
  }, []);

  // Helper to sync user's cloud library cleanly
  const formatSyncError = useCallback((err) => formatSupabaseError(err), []);

  const syncFromCloud = useCallback(
    async (sessionUser, shouldMergeGuest = false) => {
      if (!sessionUser?.id) return;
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

        if (activeUserIdRef.current !== sessionUser.id) return;
        setLikedIds(cloud.likedIds);
        setPlaylists(cloud.playlists);
        setTrackMap((prev) => ({ ...prev, ...cloud.tracks }));
        setSyncStatus('synced');
      } catch (err) {
        if (activeUserIdRef.current !== sessionUser.id) return;
        setSyncStatus('error');
        setSyncError(formatSyncError(err));
      }
    },
    [formatSyncError]
  );

  // Subscribe to Supabase auth session changes (single source of truth to prevent refresh race)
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
        setUser(nextUser);
        if (nextUser) {
          // On page load/refresh, always fetch authoritative state from Supabase
          syncFromCloud(nextUser, false);
        }
        return;
      }

      if (event === 'SIGNED_IN' && nextUser) {
        activeUserIdRef.current = nextUser.id;
        setUser(nextUser);
        if (nextUser.id !== prevId) {
          // Merge guest localStorage only on an explicit new sign-in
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
        activeUserIdRef.current = null;
        setUser(null);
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

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut().catch(() => {});
  };

  // Fetch Home Trending Songs & Popular Artists on mount
  const loadHome = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const res = await fetch(apiUrl('/api/home'));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const tSongs = data.trendingSongs || [];
      const pArtists = data.popularArtists || [];
      setTrendingSongs(tSongs);
      setPopularArtists(pArtists);
      cacheTracks(tSongs);
      setQueue((prev) => (prev.length === 0 ? tSongs : prev));
    } catch (err) {
      setHomeError(err.message || 'Failed to fetch trending music');
    } finally {
      setHomeLoading(false);
    }
  }, [cacheTracks]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  // Live debounced search when typing in top search bar
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults({ songs: [], artists: [] });
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(q)}`), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const data = await res.json();
        const sList = data.songs || [];
        const aList = data.artists || [];
        setSearchResults({ songs: sList, artists: aList });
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
    }, 320);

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

    fetch(apiUrl(`/api/artist?id=${encodeURIComponent(activeView.id)}`))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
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

  // Sync HTML5 <audio> volume & mute
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  // Core audio-only stream loader & player
  const loadAndPlayTrack = useCallback(
    async (song) => {
      const audio = audioRef.current;
      if (!audio || !song?.id) return;

      const reqId = ++playRequestIdRef.current;
      setIsLoadingAudio(true);
      setAudioError(null);
      setCurrentTime(0);
      setDuration(song.duration || 0);
      audio.pause();

      try {
        const infoRes = await fetch(
          apiUrl(`/api/audio-info?id=${encodeURIComponent(song.id)}`)
        );
        if (reqId !== playRequestIdRef.current) return;
        if (!infoRes.ok) {
          let reason = `HTTP ${infoRes.status}`;
          try {
            const errBody = await infoRes.json();
            if (errBody?.error) reason = errBody.error;
          } catch {
            const txt = await infoRes.text().catch(() => '');
            if (txt) reason = txt.slice(0, 180);
          }
          throw new Error(`Failed to extract audio stream: ${reason}`);
        }
        const info = await infoRes.json();
        if (reqId !== playRequestIdRef.current) return;

        if (!info?.streamUrl) {
          throw new Error('Server did not return a valid /api/audio stream URL.');
        }

        if (info.duration > 0) {
          setDuration(info.duration);
          cacheTracks([{ ...song, duration: info.duration }]);
        }

        audio.setAttribute('src', apiUrl(info.streamUrl));
        audio.load();
        await audio.play();
        if (reqId !== playRequestIdRef.current) return;
        setIsPlaying(true);
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        if (err?.name === 'AbortError') return;
        setIsPlaying(false);
        setAudioError(err.message || 'Audio playback failed or was blocked by the browser.');
      } finally {
        if (reqId === playRequestIdRef.current) {
          setIsLoadingAudio(false);
        }
      }
    },
    [cacheTracks]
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

  // Spacebar shortcut when not typing
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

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

  const handlePlaySong = (song, contextQueue = null) => {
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
  };

  const handlePlayQueue = (newQueue, startIndex = 0) => {
    if (!newQueue || newQueue.length === 0) return;
    cacheTracks(newQueue);
    setQueue(newQueue);
    setCurrentIndex(startIndex);
    loadAndPlayTrack(newQueue[startIndex]);
  };

  const handlePlayArtist = async (artistId) => {
    try {
      const res = await fetch(apiUrl(`/api/artist?id=${encodeURIComponent(artistId)}`));
      if (!res.ok) return;
      const data = await res.json();
      if (data.songs?.length > 0) {
        handlePlayQueue(data.songs, 0);
      }
    } catch {
      // ignore
    }
  };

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

  // Ensure background playback continues and OS metadata stays synced when
  // minimizing the browser, switching tabs, or locking the phone screen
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

  const handleVolumeChange = (val) => {
    setVolume(val);
    if (val > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  const handleToggleLike = (songOrId) => {
    const songObj = typeof songOrId === 'object' ? songOrId : trackMap[songOrId];
    const id = typeof songOrId === 'object' ? songOrId?.id : songOrId;
    if (!id) return;
    if (songObj) cacheTracks([songObj]);

    const currentlyLiked = likedIds.includes(id);
    const previousLikedIds = likedIds;
    setLikedIds((prev) =>
      currentlyLiked ? prev.filter((x) => x !== id) : [id, ...prev]
    );

    if (user?.id) {
      setSyncStatus('syncing');
      const op = currentlyLiked
        ? removeLikedSong(user.id, id)
        : addLikedSong(user.id, songObj || { id, title: 'Unknown Track' });
      op.then(() => {
        setSyncStatus('synced');
        setSyncError(null);
      }).catch((err) => {
        // Roll back UI so it reflects what is actually saved in Supabase
        setLikedIds(previousLikedIds);
        setSyncStatus('error');
        setSyncError(formatSyncError(err));
      });
    }
  };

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
    const previousPlaylists = playlists;
    setPlaylists((prev) => [...prev, newPlaylist]);
    setActiveView({ type: 'playlist', id: newPlaylist.id });
    setSearchQuery('');

    if (user?.id) {
      setSyncStatus('syncing');
      createCloudPlaylist(user.id, newPlaylist)
        .then((saved) => {
          if (saved && saved.id !== tempId) {
            setPlaylists((prev) =>
              prev.map((pl) => (pl.id === tempId ? { ...saved, songIds: pl.songIds } : pl))
            );
            setActiveView((v) =>
              v.type === 'playlist' && v.id === tempId
                ? { type: 'playlist', id: saved.id }
                : v
            );
          }
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setPlaylists(previousPlaylists);
          setActiveView({ type: 'library' });
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        });
    }
  };

  const handleAddToPlaylist = (playlistId, songOrId) => {
    const songObj = typeof songOrId === 'object' ? songOrId : trackMap[songOrId];
    const songId = typeof songOrId === 'object' ? songOrId?.id : songOrId;
    if (!songId) return;
    if (songObj) cacheTracks([songObj]);
    const previousPlaylists = playlists;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId && !pl.songIds.includes(songId)
          ? { ...pl, songIds: [...pl.songIds, songId] }
          : pl
      )
    );

    if (user?.id) {
      setSyncStatus('syncing');
      addSongToCloudPlaylist(
        user.id,
        playlistId,
        songObj || { id: songId, title: 'Unknown Track' }
      )
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setPlaylists(previousPlaylists);
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        });
    }
  };

  const handleRemoveFromPlaylist = (playlistId, songId) => {
    const previousPlaylists = playlists;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, songIds: pl.songIds.filter((id) => id !== songId) }
          : pl
      )
    );

    if (user?.id) {
      setSyncStatus('syncing');
      removeSongFromCloudPlaylist(user.id, playlistId, songId)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setPlaylists(previousPlaylists);
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        });
    }
  };

  const handleDeletePlaylist = (playlistId) => {
    const previousPlaylists = playlists;
    setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));

    if (user?.id) {
      setSyncStatus('syncing');
      deleteCloudPlaylist(user.id, playlistId)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setPlaylists(previousPlaylists);
          setSyncStatus('error');
          setSyncError(formatSyncError(err));
        });
    }
  };

  const handleNavigate = (view) => {
    setActiveView(view);
    if (view.type !== 'search') {
      setSearchQuery('');
    }
  };

  const handleCycleRepeat = () => {
    setRepeatMode((prev) =>
      prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
    );
  };

  return (
    <div className="h-dvh w-full bg-black text-white flex flex-col overflow-hidden">
      {/* Hidden Audio-Only HTML5 Element (Zero Video / Zero Ads / Background Playback Ready) */}
      <audio
        ref={audioRef}
        preload="auto"
        playsInline
        x-webkit-airplay="allow"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          const now = Date.now();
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
          if (!el.getAttribute('src')) return;
          const code = el.error?.code;
          const messages = {
            1: 'Audio playback was aborted before completing.',
            2: 'Network error while downloading the audio stream from /api/audio.',
            3: 'Audio decode error — the extracted stream may be corrupted.',
            4: 'Audio format or source is not supported or /api/audio returned an error.',
          };
          setIsLoadingAudio(false);
          setIsPlaying(false);
          setAudioError(
            (code && messages[code]) ||
              el.error?.message ||
              'Failed to play the audio stream from /api/audio.'
          );
        }}
      />

      {/* Main Shell: Sidebar + Main Content */}
      <div className="flex flex-1 min-h-0 pb-[136px] md:pb-[88px]">
        <Sidebar
          activeView={activeView}
          onNavigate={handleNavigate}
          playlists={playlists}
          likedCount={likedIds.length}
          onCreatePlaylist={() => setPlaylistModalOpen(true)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* Main Content Panel */}
        <main className="flex-1 min-w-0 md:p-2 h-full flex flex-col">
          <div className="flex-1 bg-[#121212] md:rounded-xl md:border md:border-white/5 overflow-y-auto flex flex-col">
            <TopBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSubmitSearch={saveSearchQuery}
              searchHistory={searchHistory}
              onSelectSearchHistory={(q) => {
                setSearchQuery(q);
                saveSearchQuery(q);
              }}
              onRemoveSearchHistory={removeSearchHistoryItem}
              onClearSearchHistory={clearSearchHistory}
              activeView={activeView}
              onNavigate={handleNavigate}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onCreatePlaylist={() => setPlaylistModalOpen(true)}
              user={user}
              syncStatus={syncStatus}
              syncError={syncError}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSignOut={handleSignOut}
            />

            {/* Clear Red Cloud Sync Error Banner (Supabase RLS / Table / Grant Errors) */}
            {syncError && (
              <div
                role="alert"
                className="mx-4 sm:mx-6 mt-3 rounded-xl bg-red-950/90 border border-red-500/60 p-3.5 text-red-100 flex items-start gap-3 shadow-lg"
              >
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-red-200">
                    Cloud Sync Error
                  </p>
                  <p className="text-xs text-red-100/95 mt-0.5 break-words">
                    {syncError}
                  </p>
                  {user && (
                    <button
                      type="button"
                      onClick={() => syncFromCloud(user, false)}
                      className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-500/20 hover:bg-red-500/35 text-red-100 border border-red-400/40 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry Sync</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSyncError(null)}
                  aria-label="Dismiss sync error"
                  className="p-1 rounded-full text-red-300 hover:text-white hover:bg-red-500/20 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex-1">
              <MainContent
                trendingSongs={trendingSongs}
                popularArtists={popularArtists}
                homeLoading={homeLoading}
                homeError={homeError}
                onRetryHome={loadHome}
                searchResults={searchResults}
                searchLoading={searchLoading}
                searchError={searchError}
                artistDetail={artistDetail}
                artistLoading={artistLoading}
                trackMap={trackMap}
                playlists={playlists}
                likedIds={likedIds}
                activeView={activeView}
                searchQuery={searchQuery}
                currentSong={currentSong}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                onNavigate={handleNavigate}
                onPlayToggle={handlePlaySong}
                onPlayQueue={handlePlayQueue}
                onPlayArtist={handlePlayArtist}
                onToggleLike={handleToggleLike}
                onAddToPlaylist={handleAddToPlaylist}
                onRemoveFromPlaylist={handleRemoveFromPlaylist}
                onDeletePlaylist={handleDeletePlaylist}
                onCreatePlaylist={() => setPlaylistModalOpen(true)}
                onSelectGenreSearch={(genre) => {
                  setSearchQuery(genre);
                  saveSearchQuery(genre);
                }}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Clear Red Playback Error Banner */}
      {audioError && (
        <div
          role="alert"
          className="fixed bottom-[144px] md:bottom-[98px] left-3 right-3 md:left-auto md:right-4 md:w-[460px] z-50 rounded-xl bg-red-950/95 border border-red-500/70 shadow-2xl shadow-black/60 backdrop-blur-md p-3.5 text-red-100 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-red-200 uppercase tracking-wide">
              Playback Failed{currentSong ? ` — ${currentSong.title}` : ''}
            </p>
            <p className="text-xs text-red-100/90 mt-0.5 break-words">
              {audioError}
            </p>
            {currentSong && (
              <button
                type="button"
                onClick={() => loadAndPlayTrack(currentSong)}
                className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-500/20 hover:bg-red-500/35 text-red-100 border border-red-400/40 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAudioError(null)}
            aria-label="Dismiss playback error"
            className="p-1 rounded-full text-red-300 hover:text-white hover:bg-red-500/20 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fixed Bottom Player Bar */}
      <PlayerBar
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
        onSelectArtist={(id) => handleNavigate({ type: 'artist', id })}
      />

      {/* Create Playlist Modal */}
      <PlaylistModal
        isOpen={playlistModalOpen}
        onClose={() => setPlaylistModalOpen(false)}
        onCreate={handleCreatePlaylist}
      />

      {/* Sign In / Sign Up Modal (Supabase Auth) */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

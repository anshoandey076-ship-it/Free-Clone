import React, { useState, useMemo, useEffect, useDeferredValue } from 'react';
import {
  Play,
  Pause,
  Heart,
  ListMusic,
  Plus,
  Trash2,
  BadgeCheck,
  ArrowLeft,
  Loader2,
  RefreshCw,
  Filter,
  Music,
  Users,
  Layout,
  Clock,
  Shuffle,
  Disc3,
  Podcast,
  Bookmark,
  BookmarkCheck,
  Pencil,
  Check,
  X,
  Search as SearchIcon,
  AlertCircle,
} from 'lucide-react';
import SongCard from './SongCard';
import ArtistCard from './ArtistCard';
import HoldConfirm from './HoldConfirm';
import { CountUpNumber, FlipListItem, SpotlightCard, ScrollRevealSection } from './MotionPrimitives';
import { GlidePillNav } from './GlideTabs';
import ShowCard from './ShowCard';
import TrackRow from './TrackRow';
import { ArtistViewSkeleton } from './Skeleton';
import {
  PodcastShowView,
  AccountView,
  SupportView,
  LegalView,
  LazySuspense,
} from './lazyViews';
import { SECTION_TITLES } from '../lib/routes';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function SongSkeletonGrid({ count = 10 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-md p-4 bg-[#1C1C1C]">
          <div className="aspect-square w-full rounded-md skeleton-shimmer mb-3" />
          <div className="h-3.5 skeleton-shimmer rounded-sm w-3/4 mb-2" />
          <div className="h-3 skeleton-shimmer rounded-sm w-1/2" />
        </div>
      ))}
    </div>
  );
}

function HorizontalShelf({ title, badge, onShowAll, children }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-headline-lg font-spotify-title text-white truncate">
            {title}
          </h2>
          {badge != null && (
            <span className="chip text-[#B3B3B3] shrink-0">{badge}</span>
          )}
        </div>
        {onShowAll && (
          <button
            type="button"
            onClick={onShowAll}
            className="btn-tertiary h-8 px-3 text-label-sm font-label shrink-0 btn-lift btn-press btn-focus"
          >
            Show all
          </button>
        )}
      </div>
      <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 pr-8 no-scrollbar snap-x snap-mandatory shelf-fade">
        {children}
      </div>
    </section>
  );
}

function TrackTableHeader() {
  return (
    <div className="grid grid-cols-[28px_1fr_auto] sm:grid-cols-[36px_1.5fr_1fr_auto] items-center gap-3 px-3 py-2 border-b border-[#7C7C7C]/30 text-caption text-[#B3B3B3] select-none mb-1">
      <span className="text-center">#</span>
      <span>Title</span>
      <span className="hidden sm:block">Album</span>
      <span className="flex items-center justify-end pr-2">
        <Clock className="w-3.5 h-3.5" aria-label="Duration" />
      </span>
    </div>
  );
}

function ErrorCard({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="bg-[#1C1C1C] border border-[#FF4D4D] rounded-md p-5 flex items-start gap-3"
    >
      <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" />
      <div className="space-y-2.5 min-w-0 flex-1">
        <p className="text-body-md text-white break-words">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="btn-secondary h-[40px] px-5 btn-lift btn-press btn-focus"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try again</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function MainContent({
  trendingSongs,
  popularArtists,
  popularPodcasts = [],
  recentlyPlayed = [],
  homeLoading,
  homeError,
  onRetryHome,
  searchResults,
  searchLoading,
  searchError,
  artistDetail,
  artistLoading,
  podcastDetail,
  podcastLoading,
  podcastError,
  onRetryPodcast,
  trackMap,
  playlists,
  likedIds,
  likedSet,
  followedArtistIds = [],
  savedEpisodes = [],
  episodeProgress = {},
  activeView,
  searchQuery,
  currentSong,
  isPlaying,
  isLoadingAudio,
  user,
  syncStatus,
  isOnline = true,
  audioQuality,
  playbackRate,
  onAudioQualityChange,
  onPlaybackRateChange,
  onOpenAuth,
  onSignOut,
  onOpenEqualizer,
  onResetLocalCache,
  onNavigate,
  onGoBack,
  onPlayToggle,
  onPlayQueue,
  onPlayArtist,
  onToggleLike,
  onToggleFollowArtist,
  onToggleSaveEpisode,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onUpdatePlaylist,
  onReorderPlaylistTrack,
  onDeletePlaylist,
  onCreatePlaylist,
  onSelectGenreSearch,
  onAddToQueue,
  onPlayNext,
}) {
  const [searchFilter, setSearchFilter] = useState('all');
  const [homeFilter, setHomeFilter] = useState('all');
  const [playlistFilter, setPlaylistFilter] = useState('');
  const [playlistSort, setPlaylistSort] = useState('custom');
  const [editingPlaylistId, setEditingPlaylistId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  // Incremental UI pagination limits to keep DOM fast on large lists
  const [searchSongsLimit, setSearchSongsLimit] = useState(12);
  const [likedLimit, setLikedLimit] = useState(20);
  const [playlistLimit, setPlaylistLimit] = useState(25);
  const [artistLimit, setArtistLimit] = useState(15);
  const deferredPlaylistFilter = useDeferredValue(playlistFilter);

  const normalizedQuery = searchQuery.trim();

  useEffect(() => {
    setSearchSongsLimit(12);
  }, [normalizedQuery]);

  useEffect(() => {
    setPlaylistLimit(25);
    setPlaylistFilter('');
  }, [activeView.id, activeView.type]);

  useEffect(() => {
    setArtistLimit(15);
  }, [artistDetail?.artist?.id]);

  const savedEpisodeIds = useMemo(
    () => savedEpisodes.map((ep) => ep.id),
    [savedEpisodes]
  );

  // O(1) liked test. App passes a memoized `likedSet`; fall back to an
  // includes over likedIds so the view still works if the prop is omitted.
  const isSongLiked = likedSet
    ? (id) => likedSet.has(id)
    : (id) => likedIds.includes(id);

  // Memoized liked songs list for the "Liked Songs" view. Avoids recomputing
  // the map/filter on every render (e.g. when isPlaying changes).
  const likedSongs = useMemo(
    () => likedIds.map((id) => trackMap[id]).filter(Boolean),
    [likedIds, trackMap]
  );

  // Memoized search view data (computed always; only used when normalizedQuery is truthy)
  const matchingPlaylists = useMemo(
    () =>
      playlists.filter((pl) =>
        pl.name.toLowerCase().includes(normalizedQuery.toLowerCase())
      ),
    [playlists, normalizedQuery]
  );

  const matchingAlbums = useMemo(() => {
    if (!normalizedQuery) return [];
    const albumsMap = new Map();
    for (const s of searchResults?.songs || []) {
      const alb = s.album && s.album !== 'Single' ? s.album : '';
      if (alb && !albumsMap.has(alb.toLowerCase())) {
        albumsMap.set(alb.toLowerCase(), { name: alb, song: s });
      }
    }
    return Array.from(albumsMap.values());
  }, [searchResults, normalizedQuery]);

  // Top search result (songs[0]) for the hero display
  const topSong = useMemo(
    () => (normalizedQuery ? searchResults?.songs?.[0] : undefined),
    [searchResults, normalizedQuery]
  );

  // NOT FOUND VIEW
  if (activeView.type === 'notfound') {
    return null;
  }

  // ACCOUNT & SETTINGS VIEW
  if (activeView.type === 'account') {
    return (
      <LazySuspense fallback={<SongSkeletonGrid count={4} />}>
        <AccountView
          user={user}
          syncStatus={syncStatus}
          audioQuality={audioQuality}
          onAudioQualityChange={onAudioQualityChange}
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
          onOpenAuth={onOpenAuth}
          onSignOut={onSignOut}
          onOpenEqualizer={onOpenEqualizer}
          onResetLocalCache={onResetLocalCache}
          onBack={onGoBack || (() => onNavigate({ type: 'home' }))}
        />
      </LazySuspense>
    );
  }

  // SUPPORT & HELP VIEW
  if (activeView.type === 'support') {
    return (
      <LazySuspense fallback={<SongSkeletonGrid count={4} />}>
        <SupportView
          onBack={onGoBack || (() => onNavigate({ type: 'home' }))}
        />
      </LazySuspense>
    );
  }

  // LEGAL VIEW (PRIVACY / TERMS)
  if (activeView.type === 'legal') {
    return (
      <LazySuspense fallback={<SongSkeletonGrid count={4} />}>
        <LegalView
          page={activeView.page}
          onBack={onGoBack || (() => onNavigate({ type: 'home' }))}
          onSwitchPage={(page) => onNavigate({ type: 'legal', page })}
        />
      </LazySuspense>
    );
  }

  // PODCAST SHOW DETAIL VIEW
  if (activeView.type === 'show') {
    return (
      <LazySuspense fallback={<SongSkeletonGrid count={5} />}>
        <PodcastShowView
          showDetail={podcastDetail}
          loading={podcastLoading}
          error={podcastError}
          currentSong={currentSong}
          isPlaying={isPlaying}
          isLoadingAudio={isLoadingAudio}
          savedEpisodeIds={savedEpisodeIds}
          episodeProgress={episodeProgress}
          onBack={onGoBack || (() => onNavigate({ type: 'home' }))}
          onRetry={onRetryPodcast}
          onPlayEpisode={(ep, list) => onPlayToggle(ep, list)}
          onToggleSaveEpisode={onToggleSaveEpisode}
        />
      </LazySuspense>
    );
  }

  // LIVE SEARCH RESULTS VIEW
  if (normalizedQuery.length >= 2) {
    const {
      artists: searchArtists = [],
      podcasts: searchPodcasts = [],
    } = searchResults;
    const searchSongs = searchResults?.songs || [];

    const filterPills = [
      { id: 'all', label: 'All', icon: Filter },
      { id: 'songs', label: 'Songs', icon: Music },
      { id: 'artists', label: 'Artists', icon: Users },
      { id: 'podcasts', label: 'Podcasts', icon: Podcast },
      { id: 'playlists', label: 'Playlists', icon: ListMusic },
      { id: 'albums', label: 'Albums', icon: Layout },
    ];

    const showSongs = searchFilter === 'all' || searchFilter === 'songs';
    const showArtists = searchFilter === 'all' || searchFilter === 'artists';
    const showPodcasts = searchFilter === 'all' || searchFilter === 'podcasts';
    const showPlaylists = searchFilter === 'all' || searchFilter === 'playlists';
    const showAlbums = searchFilter === 'albums';

    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-headline-display font-spotify-title text-white truncate">
              Results for &ldquo;{normalizedQuery}&rdquo;
            </h1>
            {searchLoading && (
              <Loader2 className="w-5 h-5 animate-spin text-[#1ED760] shrink-0" />
            )}
          </div>
          {!searchLoading && (
            <span className="text-caption text-[#B3B3B3]">
              {searchSongs.length} {searchSongs.length === 1 ? 'song' : 'songs'} ·{' '}
              {searchArtists.length}{' '}
              {searchArtists.length === 1 ? 'artist' : 'artists'} ·{' '}
              {searchPodcasts.length}{' '}
              {searchPodcasts.length === 1 ? 'podcast' : 'podcasts'}
            </span>
          )}
        </div>

        {searchError && <ErrorCard message={`Search error: ${searchError}`} />}

        {/* Instant Search Filter Chips */}
        <GlidePillNav
          tabs={filterPills}
          value={searchFilter}
          onChange={setSearchFilter}
          ariaLabel="Search result filters"
        />

        {showPlaylists && matchingPlaylists.length > 0 && (
          <section>
            <h2 className="text-headline-lg font-spotify-title text-white mb-3">
              Playlists
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {matchingPlaylists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'playlist', id: pl.id })}
                  className="text-left rounded-md p-4 bg-[#1C1C1C] hover:bg-[#242424] transition-colors cursor-pointer btn-lift btn-press btn-focus"
                >
                  <div className="w-10 h-10 rounded-md flex items-center justify-center mb-3 bg-[#242424]">
                    <ListMusic
                      className="w-5 h-5"
                      style={{ color: pl.accent || '#1ED760' }}
                    />
                  </div>
                  <p className="font-bold text-sm text-white truncate">{pl.name}</p>
                  <p className="text-xs text-[#B3B3B3]">{pl.songIds.length} songs</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {showAlbums && (
          <section>
            <h2 className="text-headline-lg font-spotify-title text-white mb-3">
              Albums
            </h2>
            {matchingAlbums.length === 0 ? (
              <p className="text-sm text-[#B3B3B3]">
                No matching albums found for &ldquo;{normalizedQuery}&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {matchingAlbums.map(({ name, song }) => (
                  <div
                    key={name}
                    onClick={() => onPlayToggle(song, searchSongs)}
                    className="group rounded-md p-4 bg-[#1C1C1C] hover:bg-[#242424] cursor-pointer transition-colors"
                  >
                    <img
                      src={song.cover}
                      alt={name}
                      width={300}
                      height={300}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallback) {
                          e.currentTarget.dataset.fallback = '1';
                          e.currentTarget.src = `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`;
                        }
                      }}
                      className="aspect-square w-full rounded-md object-cover mb-3 bg-[#121212]"
                    />
                    <p className="text-label-md font-label text-white truncate">{name}</p>
                    <p className="text-body-sm text-[#B3B3B3] truncate">{song.artist}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {!showSongs &&
          !showArtists &&
          !showPodcasts &&
          showPlaylists &&
          matchingPlaylists.length === 0 && (
            <p className="text-sm text-[#B3B3B3]">
              No playlists match &ldquo;{normalizedQuery}&rdquo;.
            </p>
          )}

        {showSongs &&
          (searchLoading && searchSongs.length === 0 ? (
            <SongSkeletonGrid count={5} />
          ) : searchSongs.length === 0 &&
            searchArtists.length === 0 &&
            searchPodcasts.length === 0 ? (
            <div className="bg-[#1C1C1C] rounded-md p-10 text-center">
              <p className="text-headline-md text-white mb-1">No results found</p>
              <p className="text-body-md text-[#B3B3B3]">
                Try searching for a different song title, artist, or podcast name.
              </p>
            </div>
          ) : (
            <>
              {topSong && searchFilter === 'all' && (
                <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] gap-6">
                  <div className="min-w-0">
                    <h2 className="text-headline-lg font-spotify-title text-white mb-3">
                      Top result
                    </h2>
                    <div
                      onClick={() => onPlayToggle(topSong, searchSongs)}
                      className="group rounded-md p-5 bg-[#1C1C1C] hover:bg-[#242424] transition-colors cursor-pointer relative"
                    >
                      <img
                        src={topSong.cover}
                        alt={topSong.title}
                        width={96}
                        height={96}
                        loading="eager"
                        decoding="async"
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fallback) {
                            e.currentTarget.dataset.fallback = '1';
                            e.currentTarget.src = `https://i.ytimg.com/vi/${topSong.id}/hqdefault.jpg`;
                          }
                        }}
                        className="w-24 h-24 rounded-md mb-4 object-cover bg-[#121212]"
                      />
                      <h3 className="text-headline-display font-spotify-title text-white truncate">
                        {topSong.title}
                      </h3>
                      <p className="text-body-md text-[#B3B3B3] mt-1 truncate">
                        Song ·{' '}
                        <span className="text-white font-semibold">
                          {topSong.artist}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayToggle(topSong, searchSongs);
                        }}
                        aria-label={`Play ${topSong.title}`}
                        className="absolute bottom-5 right-5 w-11 h-11 rounded-full bg-[#1ED760] text-[#000000] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                      >
                        {currentSong?.id === topSong.id && isLoadingAudio ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#000000]" />
                        ) : currentSong?.id === topSong.id && isPlaying ? (
                          <Pause className="w-5 h-5 fill-[#000000]" />
                        ) : (
                          <Play className="w-5 h-5 fill-[#000000] ml-0.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-headline-lg font-spotify-title text-white mb-3">
                      Songs
                    </h2>
                    <div className="space-y-0.5">
                      {searchSongs.slice(0, 5).map((song, idx) => (
                        <TrackRow
                          key={song.id}
                          song={song}
                          index={idx}
                          isCurrent={currentSong?.id === song.id}
                          isPlaying={isPlaying}
                          isLoadingAudio={isLoadingAudio}
                          isLiked={isSongLiked(song.id)}
                          playlists={playlists}
                          onPlayToggle={(s) => onPlayToggle(s, searchSongs)}
                          onToggleLike={onToggleLike}
                          onSelectArtist={(id) =>
                            onNavigate({ type: 'artist', id })
                          }
                          onAddToQueue={onAddToQueue}
                          onPlayNext={onPlayNext}
                          onOpenCreatePlaylist={onCreatePlaylist}
                          onAddSongToPlaylistMenu={onAddToPlaylist}
                        />
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {searchSongs.length > 0 && (
                <section className="mt-2">
                  <h2 className="text-headline-lg font-spotify-title text-white mb-3">
                    All matching tracks
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5 sm:gap-3">
                    {searchSongs.slice(0, searchSongsLimit).map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        isCurrent={currentSong?.id === song.id}
                        isPlaying={isPlaying}
                        isLoadingAudio={isLoadingAudio}
                        isLiked={isSongLiked(song.id)}
                        playlists={playlists}
                        onPlayToggle={(s) => onPlayToggle(s, searchSongs)}
                        onToggleLike={onToggleLike}
                        onSelectArtist={(id) =>
                          onNavigate({ type: 'artist', id })
                        }
                        onOpenCreatePlaylist={onCreatePlaylist}
                        onAddToPlaylist={onAddToPlaylist}
                        onAddToQueue={onAddToQueue}
                        onPlayNext={onPlayNext}
                      />
                    ))}
                  </div>
                  {searchSongs.length > searchSongsLimit && (
                    <div className="mt-4 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setSearchSongsLimit((n) => n + 12)}
                        className="btn-secondary h-[40px] px-6 text-xs btn-lift btn-press btn-focus"
                      >
                        Show more ({searchSongs.length - searchSongsLimit} remaining)
                      </button>
                    </div>
                  )}
                </section>
              )}
            </>
          ))}

        {showArtists && searchArtists.length > 0 && (
          <section>
            <h2 className="text-headline-lg font-spotify-title text-white mb-4">
              Artists
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
              {searchArtists.map((artist) => (
                <ArtistCard
                  key={artist.id}
                  artist={artist}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onPlayArtist={onPlayArtist}
                />
              ))}
            </div>
          </section>
        )}

        {showPodcasts && (
          <section>
            <h2 className="text-headline-lg font-spotify-title text-white mb-4">
              Podcasts &amp; shows
            </h2>
            {searchPodcasts.length === 0 ? (
              searchFilter === 'podcasts' ? (
                <p className="text-body-md text-[#B3B3B3]">
                  No podcasts found for &ldquo;{normalizedQuery}&rdquo;.
                </p>
              ) : null
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {searchPodcasts.map((show) => (
                  <ShowCard
                    key={show.id}
                    show={show}
                    onSelectShow={(id) => onNavigate({ type: 'show', id })}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  // SECTION "SHOW ALL" EXPANDED GRID VIEW
  if (activeView.type === 'section') {
    const slug = activeView.slug;
    const title = SECTION_TITLES[slug] || 'Discover';
    let items = [];
    let kind = 'songs';

    if (slug === 'trending-songs') items = trendingSongs;
    else if (slug === 'recently-played') items = recentlyPlayed;
    else if (slug === 'jump-back-in') items = trendingSongs.slice(2);
    else if (slug === 'made-for-you') items = [...trendingSongs].reverse();
    else if (slug === 'popular-artists') {
      items = popularArtists;
      kind = 'artists';
    } else if (slug === 'popular-podcasts') {
      items = popularPodcasts;
      kind = 'podcasts';
    }

    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-in">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onGoBack || (() => onNavigate({ type: 'home' }))}
            className="btn-tertiary px-0 btn-lift btn-press btn-focus"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-headline-display font-spotify-title text-white">
              {title}
            </h1>
            <span className="text-caption text-[#B3B3B3]">
              {items.length} items
            </span>
          </div>
        </div>

        {homeLoading && items.length === 0 ? (
          <SongSkeletonGrid count={10} />
        ) : items.length === 0 ? (
          <div className="bg-[#1C1C1C] rounded-md p-8 text-center text-[#B3B3B3]">
            Nothing here yet. Start exploring on Home.
          </div>
        ) : kind === 'artists' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {items.map((artist) => (
              <ArtistCard
                key={artist.id}
                artist={artist}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                onPlayArtist={onPlayArtist}
              />
            ))}
          </div>
        ) : kind === 'podcasts' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {items.map((show) => (
              <ShowCard
                key={show.id}
                show={show}
                onSelectShow={(id) => onNavigate({ type: 'show', id })}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {items.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                isCurrent={currentSong?.id === song.id}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                isLiked={isSongLiked(song.id)}
                playlists={playlists}
                onPlayToggle={(s) => onPlayToggle(s, items)}
                onToggleLike={onToggleLike}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                onOpenCreatePlaylist={onCreatePlaylist}
                onAddToPlaylist={onAddToPlaylist}
                onAddToQueue={onAddToQueue}
                onPlayNext={onPlayNext}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // YOUR EPISODES VIEW (SAVED PODCAST EPISODES)
  if (activeView.type === 'episodes') {
    return (
      <div className="pb-10 animate-fade-in">
        <div className="bg-[#1C1C1C] border-b border-[#7C7C7C]/20 px-4 sm:px-6 lg:px-8 pt-8 pb-6 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-md bg-[#242424] border border-[#1ED760]/40 flex items-center justify-center shrink-0">
            <Bookmark className="w-14 h-14 text-[#1ED760]" />
          </div>
          <div className="min-w-0">
            <span className="text-label-sm font-label text-[#B3B3B3]">Podcasts</span>
            <h1 className="text-headline-display font-spotify-title text-white mt-1">
              Your episodes
            </h1>
            <p className="text-body-md text-[#B3B3B3] mt-1">
              <CountUpNumber value={savedEpisodes.length} />{' '}
              {savedEpisodes.length === 1 ? 'episode' : 'episodes'} saved
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-3">
          {savedEpisodes.length === 0 ? (
            <div className="bg-[#1C1C1C] rounded-md p-8 text-center space-y-3">
              <p className="text-headline-md text-white">No saved episodes yet</p>
              <p className="text-body-md text-[#B3B3B3]">
                Bookmark podcast episodes to listen later and resume where you left off.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'section', slug: 'popular-podcasts' })}
                className="btn-primary mx-auto btn-lift btn-press btn-focus"
              >
                Browse podcasts
              </button>
            </div>
          ) : (
            savedEpisodes.map((ep) => {
              const isCurrent = currentSong?.id === ep.id;
              const progress = episodeProgress[ep.id] || 0;
              return (
                <article
                  key={ep.id}
                  onClick={() => onPlayToggle(ep, savedEpisodes)}
                  className={`rounded-md p-4 flex items-center gap-4 cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-[#242424] ring-1 ring-[#1ED760]/40'
                      : 'bg-[#1C1C1C] hover:bg-[#242424]'
                  }`}
                >
                  <div className="w-14 h-14 rounded-sm overflow-hidden bg-[#121212] shrink-0">
                    {ep.cover ? (
                      <img src={ep.cover} alt="" width={56} height={56} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#B3B3B3]">
                        <Podcast className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-label-md font-label truncate ${
                        isCurrent ? 'text-[#1ED760]' : 'text-white'
                      }`}
                    >
                      {ep.title}
                    </p>
                    <p className="text-body-sm text-[#B3B3B3] truncate">
                      {ep.showTitle || ep.artist}
                      {ep.duration > 0 ? ` · ${formatTime(ep.duration)}` : ''}
                      {progress > 0 ? ` · ${formatTime(progress)} played` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSaveEpisode?.(ep);
                    }}
                    aria-label="Remove saved episode"
                    className="p-2 rounded-full hover:bg-white/10 text-[#1ED760] cursor-pointer"
                  >
                    <BookmarkCheck className="w-4 h-4" />
                  </button>
                </article>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // LIKED SONGS VIEW
  if (activeView.type === 'liked') {

    return (
      <div className="pb-10 animate-fade-in">
        <div className="bg-[#1C1C1C] border-b border-[#7C7C7C]/20 px-4 sm:px-6 lg:px-8 pt-8 pb-6 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-md bg-[#242424] border border-[#1ED760]/40 flex items-center justify-center shrink-0">
            <Heart className="w-16 h-16 text-[#1ED760] fill-[#1ED760]" />
          </div>
          <div className="min-w-0">
            <span className="text-label-sm font-label text-[#B3B3B3]">Playlist</span>
            <h1 className="text-headline-display font-spotify-title text-white mt-1">
              Liked Songs
            </h1>
            <p className="text-body-md text-[#B3B3B3] mt-2">
              <CountUpNumber value={likedSongs.length} /> {likedSongs.length === 1 ? 'song' : 'songs'}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
          {likedSongs.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlayQueue(likedSongs, 0)}
                aria-label="Play Liked Songs"
                className="btn-primary btn-lift btn-press btn-focus"
              >
                <Play className="w-4 h-4 fill-[#000000]" />
                <span>Play all</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const shuffled = [...likedSongs].sort(() => Math.random() - 0.5);
                  onPlayQueue(shuffled, 0);
                }}
                aria-label="Shuffle Liked Songs"
                className="btn-secondary btn-lift btn-press btn-focus"
              >
                <Shuffle className="w-4 h-4 text-[#1ED760]" />
                <span>Shuffle</span>
              </button>
            </div>
          )}

          {likedSongs.length === 0 ? (
            <div className="bg-[#1C1C1C] rounded-md p-8 text-center">
              <p className="text-headline-md text-white">
                Songs you like will appear here
              </p>
              <p className="text-body-md text-[#B3B3B3] mt-1 mb-5">
                Search for any song or tap the heart icon on Trending songs.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'home' })}
                className="btn-primary mx-auto btn-lift btn-press btn-focus"
              >
                Find songs
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              <TrackTableHeader />
              {likedSongs.slice(0, likedLimit).map((song, idx) => (
                <TrackRow
                  key={song.id}
                  song={song}
                  index={idx}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={true}
                  playlists={playlists}
                  onPlayToggle={(s) => onPlayToggle(s, likedSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onAddToQueue={onAddToQueue}
                  onPlayNext={onPlayNext}
                  onOpenCreatePlaylist={onCreatePlaylist}
                  onAddSongToPlaylistMenu={onAddToPlaylist}
                />
              ))}
              {likedSongs.length > likedLimit && (
                <div className="pt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setLikedLimit((n) => n + 20)}
                    className="btn-secondary h-[40px] px-6 text-xs btn-lift btn-press btn-focus"
                  >
                    Show more ({likedSongs.length - likedLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // PLAYLIST VIEW (with inline edit, search filter, sort & track reorder)
  if (activeView.type === 'playlist') {
    const playlist = playlists.find((p) => p.id === activeView.id);
    if (!playlist) {
      return (
        <div className="p-6 space-y-3">
          <p className="text-body-md text-[#B3B3B3]">Playlist not found.</p>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'library' })}
            className="btn-secondary h-[40px] px-5 btn-lift btn-press btn-focus"
          >
            Back to library
          </button>
        </div>
      );
    }

    const baseSongs = playlist.songIds.map((id) => trackMap[id]).filter(Boolean);
    const totalDuration = baseSongs.reduce((acc, s) => acc + (s.duration || 0), 0);
    const filteredSongs = deferredPlaylistFilter.trim()
      ? baseSongs.filter((s) => {
          const needle = deferredPlaylistFilter.trim().toLowerCase();
          return (
            s.title?.toLowerCase().includes(needle) ||
            s.artist?.toLowerCase().includes(needle) ||
            s.album?.toLowerCase().includes(needle)
          );
        })
      : baseSongs;

    const displayedSongs = [...filteredSongs].sort((a, b) => {
      if (playlistSort === 'title') return (a.title || '').localeCompare(b.title || '');
      if (playlistSort === 'artist') return (a.artist || '').localeCompare(b.artist || '');
      if (playlistSort === 'duration') return (b.duration || 0) - (a.duration || 0);
      return 0;
    });

    const isEditing = editingPlaylistId === playlist.id;
    const canReorder = playlistSort === 'custom' && !playlistFilter.trim();
    const recommended = trendingSongs.filter(
      (s) => !playlist.songIds.includes(s.id)
    );

    return (
      <div className="pb-10 animate-fade-in">
        <div className="bg-[#1C1C1C] border-b border-[#7C7C7C]/20 px-4 sm:px-6 lg:px-8 pt-8 pb-6 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-md bg-[#242424] border border-[#7C7C7C]/30 flex items-center justify-center shrink-0">
            <ListMusic
              className="w-16 h-16"
              style={{ color: playlist.accent || '#1ED760' }}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <span className="text-label-sm font-label text-[#B3B3B3]">Playlist</span>
            {isEditing ? (
              <form
                className="space-y-2.5 max-w-md"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editName.trim()) {
                    onUpdatePlaylist?.(playlist.id, {
                      name: editName.trim(),
                      description: editDesc.trim(),
                    });
                  }
                  setEditingPlaylistId(null);
                }}
              >
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={48}
                  aria-label="Playlist name"
                  className="input h-[40px] rounded-md"
                />
                <input
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  maxLength={90}
                  placeholder="Add description"
                  aria-label="Playlist description"
                  className="input h-[40px] rounded-md"
                />
                <div className="flex items-center gap-2">
                  <button type="submit" className="btn-primary h-[36px] px-4 btn-lift btn-press btn-focus">
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPlaylistId(null)}
                    className="btn-tertiary h-[36px] px-3 btn-lift btn-press btn-focus"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="text-headline-display font-spotify-title text-white truncate">
                  {playlist.name}
                </h1>
                <p className="text-body-md text-[#B3B3B3]">
                  {playlist.description} · <CountUpNumber value={baseSongs.length} />{' '}
                  {baseSongs.length === 1 ? 'song' : 'songs'}
                  {totalDuration > 0 ? ` · ${formatTime(totalDuration)}` : ''}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {baseSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPlayQueue(displayedSongs, 0)}
                  className="btn-primary btn-lift btn-press btn-focus"
                >
                  <Play className="w-4 h-4 fill-[#000000]" />
                  <span>Play playlist</span>
                </button>
              )}
              {onUpdatePlaylist && !isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditName(playlist.name);
                    setEditDesc(playlist.description || '');
                    setEditingPlaylistId(playlist.id);
                  }}
                  className="btn-secondary h-[40px] px-5 btn-lift btn-press btn-focus"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
              <HoldConfirm
                holdMs={850}
                onConfirm={() => {
                  onDeletePlaylist(playlist.id);
                  onNavigate({ type: 'library' });
                }}
                ariaLabel={`Hold to delete playlist ${playlist.name}`}
                className="w-auto h-[40px] px-5 border-[#7C7C7C]/50 hover:border-[#FF4D4D] hover:text-[#FF4D4D] inline-flex items-center gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hold to Delete</span>
                </span>
              </HoldConfirm>
            </div>

            {baseSongs.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <SearchIcon className="w-3.5 h-3.5 text-[#B3B3B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={playlistFilter}
                    onChange={(e) => setPlaylistFilter(e.target.value)}
                    placeholder="Find in playlist"
                    aria-label="Filter tracks in playlist"
                    className="bg-[#242424] text-white placeholder-[#B3B3B3] text-xs rounded-full pl-8 pr-3 h-9 outline-none focus:ring-1 focus:ring-[#1ED760] w-40 sm:w-48"
                  />
                </div>
                <select
                  value={playlistSort}
                  onChange={(e) => setPlaylistSort(e.target.value)}
                  aria-label="Sort playlist tracks"
                  className="bg-[#242424] text-white text-xs font-medium rounded-full px-3.5 h-9 leading-normal outline-none border border-[#7C7C7C]/30 cursor-pointer flex items-center"
                >
                  <option value="custom">Custom order</option>
                  <option value="title">Title</option>
                  <option value="artist">Artist</option>
                  <option value="duration">Duration</option>
                </select>
              </div>
            )}
          </div>

          {displayedSongs.length === 0 ? (
            <div className="bg-[#1C1C1C] rounded-md p-6 text-body-md text-[#B3B3B3]">
              {baseSongs.length === 0
                ? 'This playlist is empty. Add songs from the recommendations below or use Search.'
                : `No tracks match "${playlistFilter}".`}
            </div>
          ) : (
            <div className="space-y-0.5">
              <TrackTableHeader />
              {displayedSongs.slice(0, playlistLimit).map((song, idx) => (
                <FlipListItem key={song.id} sortKey={`${playlistSort}-${idx}`}>
                  <TrackRow
                    song={song}
                    index={idx}
                    isCurrent={currentSong?.id === song.id}
                    isPlaying={isPlaying}
                    isLoadingAudio={isLoadingAudio}
                    isLiked={isSongLiked(song.id)}
                    playlists={playlists}
                    onPlayToggle={(s) => onPlayToggle(s, displayedSongs)}
                    onToggleLike={onToggleLike}
                    onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                    onAddToQueue={onAddToQueue}
                    onPlayNext={onPlayNext}
                    onOpenCreatePlaylist={onCreatePlaylist}
                    onAddSongToPlaylistMenu={onAddToPlaylist}
                    draggable={canReorder && displayedSongs.length > 1}
                    isDragging={draggedIdx === idx}
                    isDragOver={dragOverIdx === idx && draggedIdx !== idx}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      setDraggedIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || draggedIdx === null) return;
                      e.preventDefault();
                      if (dragOverIdx !== idx) setDragOverIdx(idx);
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      const from = draggedIdx !== null ? draggedIdx : Number(e.dataTransfer.getData('text/plain'));
                      if (Number.isInteger(from) && from !== idx) {
                        onReorderPlaylistTrack?.(playlist.id, from, idx);
                      }
                      setDraggedIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedIdx(null);
                      setDragOverIdx(null);
                    }}
                    onMoveUp={
                      canReorder && idx > 0
                        ? () => onReorderPlaylistTrack?.(playlist.id, idx, idx - 1)
                        : undefined
                    }
                    onMoveDown={
                      canReorder && idx < displayedSongs.length - 1
                        ? () => onReorderPlaylistTrack?.(playlist.id, idx, idx + 1)
                        : undefined
                    }
                    onRemoveFromPlaylist={(songId) =>
                      onRemoveFromPlaylist(playlist.id, songId)
                    }
                  />
                </FlipListItem>
              ))}
              {displayedSongs.length > playlistLimit && (
                <div className="pt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setPlaylistLimit((n) => n + 25)}
                    className="btn-secondary h-[40px] px-6 text-xs btn-lift btn-press btn-focus"
                  >
                    Show more ({displayedSongs.length - playlistLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}

          {recommended.length > 0 && (
            <section className="pt-6 border-t border-[#7C7C7C]/20">
              <h2 className="text-headline-md text-white mb-3">
                Recommended songs to add
              </h2>
              <div className="space-y-0.5">
                {recommended.slice(0, 6).map((song, idx) => (
                  <TrackRow
                    key={song.id}
                    song={song}
                    index={idx}
                    isCurrent={currentSong?.id === song.id}
                    isPlaying={isPlaying}
                    isLoadingAudio={isLoadingAudio}
                    isLiked={isSongLiked(song.id)}
                    playlists={playlists}
                    onPlayToggle={(s) => onPlayToggle(s, recommended)}
                    onToggleLike={onToggleLike}
                    onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                    onAddToQueue={onAddToQueue}
                    onPlayNext={onPlayNext}
                    onOpenCreatePlaylist={onCreatePlaylist}
                    onAddSongToPlaylistMenu={onAddToPlaylist}
                    onAddToPlaylist={(s) => onAddToPlaylist(playlist.id, s)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // ARTIST VIEW
  if (activeView.type === 'artist') {
    if (artistLoading) {
      return <ArtistViewSkeleton />;
    }

    const artist = artistDetail?.artist;
    const artistSongs = artistDetail?.songs || [];
    if (!artist) {
      return (
        <div className="p-6 space-y-3">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="btn-tertiary px-0 btn-lift btn-press btn-focus"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
          <p className="text-body-md text-[#B3B3B3]">
            {isOnline ? 'Artist details unavailable.' : 'You are offline and this artist is not cached yet.'}
          </p>
        </div>
      );
    }

    const isFollowing = followedArtistIds.includes(artist.id);

    return (
      <div className="pb-10 skeleton-handoff">
        <div className="bg-[#1C1C1C] border-b border-[#7C7C7C]/20 px-4 sm:px-6 lg:px-8 pt-6 pb-8">
          <button
            type="button"
            onClick={onGoBack || (() => onNavigate({ type: 'home' }))}
            className="btn-tertiary px-0 mb-5 btn-lift btn-press btn-focus"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end gap-5">
            {artist.avatar ? (
              <img
                src={artist.avatar}
                alt={artist.name}
                width={144}
                height={144}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-36 h-36 sm:w-44 sm:h-44 rounded-full object-cover shrink-0 bg-[#242424]"
              />
            ) : (
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-[#242424] flex items-center justify-center text-4xl font-bold text-white shrink-0">
                {artist.name[0]}
              </div>
            )}
            <div className="space-y-1">
              {artist.verified && (
                <div className="inline-flex items-center gap-1.5 text-caption text-white">
                  <BadgeCheck className="w-4 h-4 text-[#1ED760]" />
                  <span>Verified artist</span>
                </div>
              )}
              <h1 className="text-headline-display font-spotify-title text-white">
                {artist.name}
              </h1>
              <p className="text-body-md text-[#B3B3B3]">{artist.monthlyListeners}</p>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            {artistSongs.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayQueue(artistSongs, 0)}
                className="btn-primary btn-lift btn-press btn-focus"
              >
                <Play className="w-4 h-4 fill-[#000000]" />
                <span>Play top tracks</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleFollowArtist?.(artist)}
              className="btn-secondary h-[48px] px-6 btn-lift btn-press btn-focus"
            >
              <span>{isFollowing ? 'Following' : 'Follow'}</span>
            </button>
          </div>

          <h2 className="text-headline-lg font-spotify-title text-white">
            Popular tracks
          </h2>
          <div className="space-y-0.5">
            <TrackTableHeader />
            {artistSongs.slice(0, artistLimit).map((song, idx) => (
              <TrackRow
                key={song.id}
                song={song}
                index={idx}
                isCurrent={currentSong?.id === song.id}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                isLiked={isSongLiked(song.id)}
                playlists={playlists}
                onPlayToggle={(s) => onPlayToggle(s, artistSongs)}
                onToggleLike={onToggleLike}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                onAddToQueue={onAddToQueue}
                onPlayNext={onPlayNext}
                onOpenCreatePlaylist={onCreatePlaylist}
                onAddSongToPlaylistMenu={onAddToPlaylist}
              />
            ))}
            {artistSongs.length > artistLimit && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setArtistLimit((n) => n + 15)}
                  className="btn-secondary h-[40px] px-6 text-xs btn-lift btn-press btn-focus"
                >
                  Show more ({artistSongs.length - artistLimit} remaining)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // LIBRARY VIEW
  if (activeView.type === 'library') {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-headline-display font-spotify-title text-white">
            Your library
          </h1>
          <button type="button" onClick={onCreatePlaylist} className="btn-primary h-[40px] px-5 btn-lift btn-press btn-focus">
            <Plus className="w-4 h-4" />
            <span>Create playlist</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'liked' })}
            className="text-left rounded-md p-5 bg-[#242424] border border-[#1ED760]/40 hover:bg-[#242424]/85 transition-colors cursor-pointer flex flex-col justify-between min-h-[156px] btn-lift btn-press btn-focus"
          >
            <div className="w-11 h-11 rounded-full bg-[#1ED760]/15 flex items-center justify-center">
              <Heart className="w-5 h-5 text-[#1ED760] fill-[#1ED760]" />
            </div>
            <div>
              <h2 className="text-headline-md text-white">Liked Songs</h2>
              <p className="text-caption text-[#B3B3B3] mt-0.5">
                {likedIds.length} {likedIds.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ type: 'episodes' })}
            className="text-left rounded-md p-5 bg-[#1C1C1C] hover:bg-[#242424] transition-colors cursor-pointer flex flex-col justify-between min-h-[156px] btn-lift btn-press btn-focus"
          >
            <div className="w-11 h-11 rounded-full bg-[#242424] flex items-center justify-center">
              <Bookmark className="w-5 h-5 text-[#1ED760]" />
            </div>
            <div>
              <h2 className="text-headline-md text-white">Your Episodes</h2>
              <p className="text-caption text-[#B3B3B3] mt-0.5">
                {savedEpisodes.length}{' '}
                {savedEpisodes.length === 1 ? 'episode' : 'episodes'}
              </p>
            </div>
          </button>

          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigate({ type: 'playlist', id: pl.id })}
              className="text-left rounded-md p-5 bg-[#1C1C1C] hover:bg-[#242424] transition-colors cursor-pointer flex flex-col justify-between min-h-[156px] btn-lift btn-press btn-focus"
            >
              <div className="w-11 h-11 rounded-md flex items-center justify-center bg-[#242424]">
                <ListMusic
                  className="w-5 h-5"
                  style={{ color: pl.accent || '#1ED760' }}
                />
              </div>
              <div>
                <h2 className="text-headline-md text-white truncate">{pl.name}</h2>
                <p className="text-caption text-[#B3B3B3] truncate mt-0.5">
                  {pl.songIds.length}{' '}
                  {pl.songIds.length === 1 ? 'song' : 'songs'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // SEARCH BROWSE VIEW (empty query)
  if (activeView.type === 'search') {
    const browseCategories = [
      { label: 'Pop Hits', query: 'Pop Hits', tag: 'Music' },
      { label: 'Lo-Fi Beats', query: 'Lo-Fi Beats', tag: 'Focus' },
      { label: 'Hip Hop', query: 'Hip Hop', tag: 'Music' },
      { label: 'Electronic', query: 'Electronic', tag: 'Energy' },
      { label: 'Indie Rock', query: 'Indie Rock', tag: 'Music' },
      { label: 'Jazz Chill', query: 'Jazz Chill', tag: 'Mood' },
      { label: 'Bollywood Hits', query: 'Bollywood Hits', tag: 'Regional' },
      { label: 'Podcasts', query: 'technology podcast', tag: 'Shows' },
    ];
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-fade-in">
        <div>
          <h1 className="text-headline-display font-spotify-title text-white mb-4">
            Browse all
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {browseCategories.map((item, idx) => {
              const previewSong = trendingSongs[idx];
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSelectGenreSearch(item.query)}
                  className="group relative overflow-hidden rounded-md p-4 h-32 text-left bg-[#1C1C1C] hover:bg-[#242424] border border-[#7C7C7C]/20 transition-colors cursor-pointer flex flex-col justify-between btn-lift btn-press btn-focus"
                >
                  <div className="relative z-10 space-y-1 max-w-[72%]">
                    <span className="font-spotify-title text-headline-md text-white block drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                      {item.label}
                    </span>
                    <span className="chip text-[#B3B3B3]">{item.tag}</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-3/4 bg-gradient-to-r from-[#1C1C1C] via-[#1C1C1C]/85 to-transparent z-[5]"
                  />
                  {previewSong?.cover ? (
                    <img
                      src={previewSong.cover}
                      alt=""
                      aria-hidden="true"
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-md object-cover absolute -bottom-2 -right-2 rotate-[12deg] group-hover:rotate-[6deg] transition-transform duration-300"
                    />
                  ) : (
                    <Disc3 className="w-16 h-16 text-[#7C7C7C]/30 absolute -bottom-3 -right-3" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {trendingSongs.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-headline-lg font-spotify-title text-white">
                Trending songs
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'section', slug: 'trending-songs' })}
                className="btn-tertiary h-8 px-3 text-label-sm font-label btn-lift btn-press btn-focus"
              >
                Show all
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {trendingSongs.slice(0, 5).map((song) => (
                <SongCard
                  key={song.id}
                  song={song}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={isSongLiked(song.id)}
                  playlists={playlists}
                  onPlayToggle={(s) => onPlayToggle(s, trendingSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onOpenCreatePlaylist={onCreatePlaylist}
                  onAddToPlaylist={onAddToPlaylist}
                  onAddToQueue={onAddToQueue}
                  onPlayNext={onPlayNext}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // HOME VIEW (Default — Chips + Tonal Quick-Pick + Horizontal Carousels)
  const featuredSong = trendingSongs[0] || null;
  const isFeaturedCurrent = featuredSong && currentSong?.id === featuredSong.id;
  const isFeaturedLiked = featuredSong ? isSongLiked(featuredSong.id) : false;

  const showHomeMusic = homeFilter === 'all' || homeFilter === 'music';
  const showHomePodcasts = homeFilter === 'all' || homeFilter === 'podcasts';
  const showHomeArtists = homeFilter === 'all' || homeFilter === 'music';

  const homeFilterTabs = [
    { id: 'all', label: 'All' },
    { id: 'music', label: 'Music' },
    { id: 'podcasts', label: 'Podcasts' },
  ];

  return (
    <div className="hero-mesh px-4 sm:px-6 lg:px-8 py-6 space-y-[48px] animate-fade-in">
      {/* Greeting, Category Chips, Featured Spotlight & Quick-Pick */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-headline-display font-spotify-title text-white">
            {getGreeting()}
          </h1>
        </div>

        {/* Filter Chips */}
        <GlidePillNav
          tabs={homeFilterTabs}
          value={homeFilter}
          onChange={setHomeFilter}
          ariaLabel="Home feed filters"
        />

        {/* Featured #1 Trending Spotlight (flat tonal elevation per DESIGN.md) */}
        {showHomeMusic && featuredSong && (
          <div
            onClick={() => onPlayToggle(featuredSong, trendingSongs)}
            className="group rounded-md bg-[#1C1C1C] hover:bg-[#242424] border border-[#7C7C7C]/20 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5 transition-colors cursor-pointer"
          >
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-md overflow-hidden shrink-0 bg-[#121212]">
              <img
                src={toWebpThumb(featuredSong.cover, 256)}
                alt={featuredSong.title}
                width={128}
                height={128}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (!e.currentTarget.dataset.fallback) {
                    e.currentTarget.dataset.fallback = '1';
                    e.currentTarget.src = getFallbackThumb(featuredSong.id);
                  }
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center">
                <span className="chip text-[#1ED760] font-semibold">
                  Trending #1
                </span>
              </div>
              <h2 className="text-headline-display font-spotify-title text-white truncate">
                {featuredSong.title}
              </h2>
              <p className="text-body-md text-[#B3B3B3] truncate">
                {featuredSong.artist}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlayToggle(featuredSong, trendingSongs);
                  }}
                  className="btn-primary btn-lift btn-press btn-focus"
                >
                  {isFeaturedCurrent && isLoadingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#000000]" />
                  ) : isFeaturedCurrent && isPlaying ? (
                    <Pause className="w-4 h-4 fill-[#000000]" />
                  ) : (
                    <Play className="w-4 h-4 fill-[#000000] ml-0.5" />
                  )}
                  <span>{isFeaturedCurrent && isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(featuredSong);
                  }}
                  aria-label={
                    isFeaturedLiked ? 'Unlike featured song' : 'Like featured song'
                  }
                  className="btn-secondary btn-lift btn-press btn-focus"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFeaturedLiked ? 'text-[#1ED760] fill-[#1ED760]' : ''
                    }`}
                  />
                  <span>{isFeaturedLiked ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick-Pick Compact Grid */}
        {showHomeMusic && (
          <div className="grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'liked' })}
              className="group relative flex items-center gap-3 bg-[#1C1C1C] hover:bg-[#242424] rounded-md overflow-hidden pr-3 transition-colors cursor-pointer text-left btn-lift btn-press btn-focus"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#242424] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 text-[#1ED760] fill-[#1ED760]" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-label-md font-label text-white truncate block">
                  Liked Songs
                </span>
                <span className="text-caption text-[#B3B3B3] truncate block">
                  {likedIds.length} saved
                </span>
              </div>
              <div className="hidden sm:flex w-8 h-8 rounded-full bg-[#1ED760] text-[#000000] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <Play className="w-3.5 h-3.5 fill-[#000000] ml-0.5" />
              </div>
            </button>

            {playlists.slice(0, 2).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onNavigate({ type: 'playlist', id: pl.id })}
                className="group relative flex items-center gap-3 bg-[#1C1C1C] hover:bg-[#242424] rounded-md overflow-hidden pr-3 transition-colors cursor-pointer text-left btn-lift btn-press btn-focus"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#242424] flex items-center justify-center shrink-0">
                  <ListMusic
                    className="w-5 h-5"
                    style={{ color: pl.accent || '#1ED760' }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-label-md font-label text-white truncate block">
                    {pl.name}
                  </span>
                  <span className="text-caption text-[#B3B3B3] truncate block">
                    {pl.songIds.length}{' '}
                    {pl.songIds.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>
                <div className="hidden sm:flex w-8 h-8 rounded-full bg-[#1ED760] text-[#000000] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <Play className="w-3.5 h-3.5 fill-[#000000] ml-0.5" />
                </div>
              </button>
            ))}

            {trendingSongs
              .slice(0, Math.max(0, 5 - playlists.slice(0, 2).length))
              .map((song) => (
                <button
                  key={`qp-${song.id}`}
                  type="button"
                  onClick={() => onPlayToggle(song, trendingSongs)}
                  className="group relative flex items-center gap-3 bg-[#1C1C1C] hover:bg-[#242424] rounded-md overflow-hidden pr-3 transition-colors cursor-pointer text-left btn-lift btn-press btn-focus"
                >
                  <img
                    src={song.cover}
                    alt={song.title}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      if (!e.currentTarget.dataset.fallback) {
                        e.currentTarget.dataset.fallback = '1';
                        e.currentTarget.src = `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`;
                      }
                    }}
                    className="w-12 h-12 sm:w-14 sm:h-14 object-cover shrink-0 bg-[#121212]"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-label-md font-label text-white truncate block">
                      {song.title}
                    </span>
                    <span className="text-caption text-[#B3B3B3] truncate block">
                      {song.artist}
                    </span>
                  </div>
                  <div className="hidden sm:flex w-8 h-8 rounded-full bg-[#1ED760] text-[#000000] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <Play className="w-3.5 h-3.5 fill-[#000000] ml-0.5" />
                  </div>
                </button>
              ))}
          </div>
        )}
      </section>

      {/* Recently Played Shelf */}
      {showHomeMusic && recentlyPlayed.length > 0 && (
        <HorizontalShelf
          title="Recently played"
          badge={recentlyPlayed.length}
          onShowAll={() => onNavigate({ type: 'section', slug: 'recently-played' })}
        >
          {recentlyPlayed.map((song) => (
            <div
              key={`recent-${song.id}`}
              className="w-[172px] sm:w-[192px] shrink-0 snap-start"
            >
              <SongCard
                song={song}
                isCurrent={currentSong?.id === song.id}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                isLiked={isSongLiked(song.id)}
                playlists={playlists}
                onPlayToggle={(s) => onPlayToggle(s, recentlyPlayed)}
                onToggleLike={onToggleLike}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                onOpenCreatePlaylist={onCreatePlaylist}
                onAddToPlaylist={onAddToPlaylist}
                onAddToQueue={onAddToQueue}
                onPlayNext={onPlayNext}
              />
            </div>
          ))}
        </HorizontalShelf>
      )}

      {/* Trending Songs Shelf / Grid */}
      {showHomeMusic && (
        <section>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-headline-display font-spotify-title text-white">
              Trending songs
            </h2>
            <div className="flex items-center gap-2">
              {homeError && (
                <button
                  type="button"
                  onClick={onRetryHome}
                  className="btn-tertiary h-8 px-3 text-xs text-[#1ED760]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
              {trendingSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ type: 'section', slug: 'trending-songs' })
                  }
                  className="btn-tertiary h-8 px-3 text-label-sm font-label btn-lift btn-press btn-focus"
                >
                  Show all
                </button>
              )}
            </div>
          </div>

          {homeLoading && trendingSongs.length === 0 ? (
            <SongSkeletonGrid count={10} />
          ) : homeError && trendingSongs.length === 0 ? (
            <ErrorCard
              message={`Could not load trending music (${homeError}).`}
              onRetry={onRetryHome}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 skeleton-handoff">
              {trendingSongs.slice(0, 10).map((song) => (
                <SongCard
                  key={song.id}
                  song={song}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={isSongLiked(song.id)}
                  playlists={playlists}
                  onPlayToggle={(s) => onPlayToggle(s, trendingSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onOpenCreatePlaylist={onCreatePlaylist}
                  onAddToPlaylist={onAddToPlaylist}
                  onAddToQueue={onAddToQueue}
                  onPlayNext={onPlayNext}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular Artists */}
      {showHomeArtists && (
        <ScrollRevealSection>
          <section>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-headline-display font-spotify-title text-white">
                Popular artists
              </h2>
              {popularArtists.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ type: 'section', slug: 'popular-artists' })
                  }
                  className="btn-tertiary h-8 px-3 text-label-sm font-label btn-lift btn-press btn-focus"
                >
                  Show all
                </button>
              )}
            </div>

            {homeLoading && popularArtists.length === 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="rounded-md p-4 bg-[#1C1C1C]">
                    <div className="aspect-square w-full rounded-full skeleton-shimmer mb-3" />
                    <div className="h-3.5 skeleton-shimmer rounded-sm w-3/4 mb-1.5" />
                    <div className="h-3 skeleton-shimmer rounded-sm w-1/2" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4 skeleton-handoff">
                {popularArtists.slice(0, 6).map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                    onPlayArtist={onPlayArtist}
                  />
                ))}
              </div>
            )}
          </section>
        </ScrollRevealSection>
      )}

      {/* Popular Podcasts */}
      {showHomePodcasts && (popularPodcasts.length > 0 || homeLoading) && (
        <ScrollRevealSection>
          <section className="pb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-headline-display font-spotify-title text-white">
                Popular podcasts
              </h2>
              {popularPodcasts.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ type: 'section', slug: 'popular-podcasts' })
                  }
                  className="btn-tertiary h-8 px-3 text-label-sm font-label btn-lift btn-press btn-focus"
                >
                  Show all
                </button>
              )}
            </div>

            {homeLoading && popularPodcasts.length === 0 ? (
              <SongSkeletonGrid count={5} />
            ) : (
              <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 pr-8 no-scrollbar snap-x snap-mandatory shelf-fade">
                {popularPodcasts.map((show) => (
                  <div
                    key={show.id}
                    className="w-[172px] sm:w-[192px] shrink-0 snap-start"
                  >
                    <ShowCard
                      show={show}
                      onSelectShow={(id) => onNavigate({ type: 'show', id })}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </ScrollRevealSection>
      )}
    </div>
  );
}

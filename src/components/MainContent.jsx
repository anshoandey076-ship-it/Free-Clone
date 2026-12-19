import React from 'react';
import {
  Play,
  Pause,
  Heart,
  ListMusic,
  Plus,
  Trash2,
  BadgeCheck,
  Sparkles,
  ArrowLeft,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import SongCard from './SongCard';
import ArtistCard from './ArtistCard';
import TrackRow from './TrackRow';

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
        <div
          key={i}
          className="rounded-xl p-3 sm:p-3.5 bg-[#181818] border border-white/5 animate-pulse"
        >
          <div className="aspect-square w-full rounded-lg bg-[#282828] mb-3" />
          <div className="h-3.5 bg-[#282828] rounded w-3/4 mb-2" />
          <div className="h-3 bg-[#282828] rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}

export default function MainContent({
  trendingSongs,
  popularArtists,
  homeLoading,
  homeError,
  onRetryHome,
  searchResults,
  searchLoading,
  searchError,
  artistDetail,
  artistLoading,
  trackMap,
  playlists,
  likedIds,
  activeView,
  searchQuery,
  currentSong,
  isPlaying,
  isLoadingAudio,
  onNavigate,
  onPlayToggle,
  onPlayQueue,
  onPlayArtist,
  onToggleLike,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onDeletePlaylist,
  onCreatePlaylist,
  onSelectGenreSearch,
}) {
  const normalizedQuery = searchQuery.trim();

  // LIVE SEARCH RESULTS VIEW (triggered whenever user types in the top search bar)
  if (normalizedQuery) {
    const { songs: searchSongs, artists: searchArtists } = searchResults;
    const topSong = searchSongs[0];

    return (
      <div className="px-4 sm:px-6 py-5 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Results for &ldquo;{normalizedQuery}&rdquo;
            </h1>
            {searchLoading && (
              <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
            )}
          </div>
          {!searchLoading && (
            <span className="text-xs text-[#B3B3B3]">
              {searchSongs.length} {searchSongs.length === 1 ? 'song' : 'songs'} ·{' '}
              {searchArtists.length}{' '}
              {searchArtists.length === 1 ? 'artist' : 'artists'}
            </span>
          )}
        </div>

        {searchError && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm text-red-300">
            Search error: {searchError}
          </div>
        )}

        {searchLoading && searchSongs.length === 0 ? (
          <SongSkeletonGrid count={5} />
        ) : searchSongs.length === 0 && searchArtists.length === 0 ? (
          <div className="bg-[#181818] border border-white/5 rounded-2xl p-10 text-center">
            <p className="text-lg font-semibold text-white mb-1">
              No live tracks found
            </p>
            <p className="text-sm text-[#B3B3B3]">
              Try searching for a different song title or artist name.
            </p>
          </div>
        ) : (
          <>
            {topSong && (
              <section className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
                <div>
                  <h2 className="text-lg font-bold text-white mb-3">Top Result</h2>
                  <div
                    onClick={() => onPlayToggle(topSong, searchSongs)}
                    className="group bg-[#181818] hover:bg-[#242424] border border-white/5 rounded-xl p-5 transition-colors cursor-pointer relative"
                  >
                    <img
                      src={topSong.cover}
                      alt={topSong.title}
                      onError={(e) => {
                        const fb = `https://i.ytimg.com/vi/${topSong.id}/hqdefault.jpg`;
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                      }}
                      className="w-24 h-24 rounded-lg shadow-xl mb-4 object-cover bg-[#121212]"
                    />
                    <h3 className="text-2xl font-extrabold text-white truncate">
                      {topSong.title}
                    </h3>
                    <p className="text-sm text-[#B3B3B3] mt-1 truncate">
                      Song ·{' '}
                      <span className="text-white font-medium">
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
                      className="absolute bottom-5 right-5 w-12 h-12 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer"
                    >
                      {currentSong?.id === topSong.id && isLoadingAudio ? (
                        <Loader2 className="w-5 h-5 animate-spin text-black" />
                      ) : currentSong?.id === topSong.id && isPlaying ? (
                        <Pause className="w-5 h-5 fill-black" />
                      ) : (
                        <Play className="w-5 h-5 fill-black ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-white mb-3">Songs</h2>
                  <div className="space-y-1">
                    {searchSongs.slice(0, 6).map((song, idx) => (
                      <TrackRow
                        key={song.id}
                        song={song}
                        index={idx}
                        isCurrent={currentSong?.id === song.id}
                        isPlaying={isPlaying}
                        isLoadingAudio={isLoadingAudio}
                        isLiked={likedIds.includes(song.id)}
                        onPlayToggle={(s) => onPlayToggle(s, searchSongs)}
                        onToggleLike={onToggleLike}
                        onSelectArtist={(id) =>
                          onNavigate({ type: 'artist', id })
                        }
                      />
                    ))}
                  </div>
                </div>
              </section>
            )}

            {searchSongs.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">
                  All Matching Tracks
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                  {searchSongs.map((song) => (
                    <SongCard
                      key={song.id}
                      song={song}
                      isCurrent={currentSong?.id === song.id}
                      isPlaying={isPlaying}
                      isLoadingAudio={isLoadingAudio}
                      isLiked={likedIds.includes(song.id)}
                      playlists={playlists}
                      onPlayToggle={(s) => onPlayToggle(s, searchSongs)}
                      onToggleLike={onToggleLike}
                      onSelectArtist={(id) =>
                        onNavigate({ type: 'artist', id })
                      }
                      onAddToPlaylist={onAddToPlaylist}
                    />
                  ))}
                </div>
              </section>
            )}

            {searchArtists.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">
                  Artists
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
                  {searchArtists.map((artist) => (
                    <ArtistCard
                      key={artist.id}
                      artist={artist}
                      onSelectArtist={(id) =>
                        onNavigate({ type: 'artist', id })
                      }
                      onPlayArtist={onPlayArtist}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  // LIKED SONGS VIEW
  if (activeView.type === 'liked') {
    const likedSongs = likedIds
      .map((id) => trackMap[id])
      .filter(Boolean);

    return (
      <div className="pb-8">
        <div className="bg-gradient-to-b from-[#450af5]/60 via-[#2a156e]/40 to-[#121212] px-4 sm:px-6 pt-8 pb-6 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-xl bg-gradient-to-br from-[#450af5] to-[#c4efd9] flex items-center justify-center shadow-2xl shrink-0">
            <Heart className="w-16 h-16 text-white fill-white" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-white/80">
              Playlist
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white mt-1">
              Liked Songs
            </h1>
            <p className="text-sm text-[#B3B3B3] mt-2">
              {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 space-y-4">
          {likedSongs.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayQueue(likedSongs, 0)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-sm shadow-lg hover:scale-105 transition-transform cursor-pointer"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>Play Liked Songs</span>
            </button>
          )}

          {likedSongs.length === 0 ? (
            <div className="bg-[#181818] border border-white/5 rounded-2xl p-8 text-center">
              <p className="text-base font-semibold text-white">
                Songs you like will appear here
              </p>
              <p className="text-sm text-[#B3B3B3] mt-1 mb-4">
                Search for any song or tap the heart icon on Trending Songs.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'home' })}
                className="px-5 py-2 rounded-full bg-white text-black text-sm font-bold hover:scale-105 transition-transform cursor-pointer"
              >
                Explore Trending Songs
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {likedSongs.map((song, idx) => (
                <TrackRow
                  key={song.id}
                  song={song}
                  index={idx}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={true}
                  onPlayToggle={(s) => onPlayToggle(s, likedSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // PLAYLIST VIEW
  if (activeView.type === 'playlist') {
    const playlist = playlists.find((p) => p.id === activeView.id);
    if (!playlist) {
      return (
        <div className="p-6">
          <p className="text-[#B3B3B3]">Playlist not found.</p>
        </div>
      );
    }

    const playlistSongs = playlist.songIds
      .map((id) => trackMap[id])
      .filter(Boolean);
    const recommended = trendingSongs.filter(
      (s) => !playlist.songIds.includes(s.id)
    );

    return (
      <div className="pb-8">
        <div
          className="px-4 sm:px-6 pt-8 pb-6 flex flex-col sm:flex-row sm:items-end gap-5"
          style={{
            background: `linear-gradient(to bottom, ${playlist.accent || '#1DB954'}44, #121212)`,
          }}
        >
          <div
            className="w-36 h-36 sm:w-44 sm:h-44 rounded-xl flex items-center justify-center shadow-2xl shrink-0 border border-white/10"
            style={{
              background: `linear-gradient(135deg, ${playlist.accent || '#1DB954'}55, #181818)`,
            }}
          >
            <ListMusic
              className="w-16 h-16"
              style={{ color: playlist.accent || '#1DB954' }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-white/80">
              Created Playlist
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white mt-1 truncate">
              {playlist.name}
            </h1>
            <p className="text-sm text-[#B3B3B3] mt-2">
              {playlist.description} · {playlistSongs.length}{' '}
              {playlistSongs.length === 1 ? 'song' : 'songs'}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            {playlistSongs.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayQueue(playlistSongs, 0)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-sm shadow-lg hover:scale-105 transition-transform cursor-pointer"
              >
                <Play className="w-4 h-4 fill-black" />
                <span>Play Playlist</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onDeletePlaylist(playlist.id);
                onNavigate({ type: 'library' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1E1E1E] hover:bg-red-500/20 text-xs font-semibold text-[#B3B3B3] hover:text-red-400 border border-white/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Playlist</span>
            </button>
          </div>

          {playlistSongs.length === 0 ? (
            <div className="bg-[#181818] border border-white/5 rounded-xl p-6 text-sm text-[#B3B3B3]">
              This playlist is empty. Add songs from the recommendations below or search for any track!
            </div>
          ) : (
            <div className="space-y-1">
              {playlistSongs.map((song, idx) => (
                <TrackRow
                  key={song.id}
                  song={song}
                  index={idx}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={likedIds.includes(song.id)}
                  onPlayToggle={(s) => onPlayToggle(s, playlistSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onRemoveFromPlaylist={(songId) =>
                    onRemoveFromPlaylist(playlist.id, songId)
                  }
                />
              ))}
            </div>
          )}

          {recommended.length > 0 && (
            <section className="pt-4 border-t border-white/10">
              <h2 className="text-lg font-bold text-white mb-3">
                Trending Songs to Add
              </h2>
              <div className="space-y-1">
                {recommended.slice(0, 6).map((song, idx) => (
                  <TrackRow
                    key={song.id}
                    song={song}
                    index={idx}
                    isCurrent={currentSong?.id === song.id}
                    isPlaying={isPlaying}
                    isLoadingAudio={isLoadingAudio}
                    isLiked={likedIds.includes(song.id)}
                    onPlayToggle={(s) => onPlayToggle(s, recommended)}
                    onToggleLike={onToggleLike}
                    onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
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
      return (
        <div className="p-8 flex items-center gap-3 text-[#B3B3B3]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
          <span>Loading artist tracks...</span>
        </div>
      );
    }

    const artist = artistDetail?.artist;
    const artistSongs = artistDetail?.songs || [];
    if (!artist) {
      return (
        <div className="p-6 space-y-3">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B3B3B3] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
          <p className="text-sm text-[#B3B3B3]">Artist details unavailable.</p>
        </div>
      );
    }

    return (
      <div className="pb-8">
        <div
          className="px-4 sm:px-6 pt-6 pb-6"
          style={{
            background: `linear-gradient(to bottom, ${artist.accent || '#1DB954'}44, #121212)`,
          }}
        >
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B3B3B3] hover:text-white mb-5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end gap-5">
            {artist.avatar ? (
              <img
                src={artist.avatar}
                alt={artist.name}
                className="w-36 h-36 sm:w-44 sm:h-44 rounded-full object-cover shadow-2xl ring-2 ring-white/10 shrink-0 bg-[#181818]"
              />
            ) : (
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-[#282828] flex items-center justify-center text-4xl font-bold text-white shrink-0">
                {artist.name[0]}
              </div>
            )}
            <div>
              {artist.verified && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white mb-1">
                  <BadgeCheck className="w-4 h-4 text-[#1DB954]" />
                  <span>Verified Artist</span>
                </div>
              )}
              <h1 className="text-3xl sm:text-5xl font-extrabold text-white">
                {artist.name}
              </h1>
              <p className="text-sm text-[#B3B3B3] mt-2">
                {artist.monthlyListeners}
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 space-y-5">
          {artistSongs.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayQueue(artistSongs, 0)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black font-bold text-sm shadow-lg hover:scale-105 transition-transform cursor-pointer"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>Play Top Tracks</span>
            </button>
          )}

          <h2 className="text-lg font-bold text-white">Popular Tracks</h2>
          <div className="space-y-1">
            {artistSongs.map((song, idx) => (
              <TrackRow
                key={song.id}
                song={song}
                index={idx}
                isCurrent={currentSong?.id === song.id}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                isLiked={likedIds.includes(song.id)}
                onPlayToggle={(s) => onPlayToggle(s, artistSongs)}
                onToggleLike={onToggleLike}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // LIBRARY VIEW
  if (activeView.type === 'library') {
    return (
      <div className="px-4 sm:px-6 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">Your Library</h1>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Playlist</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'liked' })}
            className="text-left rounded-xl p-5 bg-gradient-to-br from-[#450af5] to-[#1f7a5c] hover:brightness-110 transition-all shadow-xl cursor-pointer flex flex-col justify-between min-h-[160px]"
          >
            <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">Liked Songs</h2>
              <p className="text-xs text-white/80 mt-0.5">
                {likedIds.length} {likedIds.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          </button>

          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigate({ type: 'playlist', id: pl.id })}
              className="text-left rounded-xl p-5 bg-[#181818] hover:bg-[#242424] border border-white/5 transition-all cursor-pointer flex flex-col justify-between min-h-[160px]"
            >
              <div
                className="w-11 h-11 rounded-lg flex items-center justify-center border border-white/10"
                style={{ backgroundColor: `${pl.accent || '#1DB954'}22` }}
              >
                <ListMusic
                  className="w-5 h-5"
                  style={{ color: pl.accent || '#1DB954' }}
                />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white truncate">
                  {pl.name}
                </h2>
                <p className="text-xs text-[#B3B3B3] truncate mt-0.5">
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

  // SEARCH VIEW (when query is empty)
  if (activeView.type === 'search') {
    const browseQueries = [
      { label: 'Pop Hits', color: '#1DB954' },
      { label: 'Lo-Fi Beats', color: '#0284c7' },
      { label: 'Synthwave', color: '#db2777' },
      { label: 'Hip Hop', color: '#7c3aed' },
      { label: 'Electronic', color: '#ea580c' },
      { label: 'Indie Rock', color: '#0d9488' },
      { label: 'Jazz Chill', color: '#ca8a04' },
      { label: 'Bollywood Hits', color: '#dc2626' },
    ];
    return (
      <div className="px-4 sm:px-6 py-6 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white mb-4">
            Search YouTube Music
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {browseQueries.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onSelectGenreSearch(item.label)}
                className="relative overflow-hidden rounded-xl p-4 h-28 text-left font-extrabold text-lg text-white shadow-lg hover:scale-[1.02] transition-transform cursor-pointer"
                style={{ backgroundColor: item.color }}
              >
                <span>{item.label}</span>
                <Sparkles className="w-12 h-12 text-black/20 absolute -bottom-2 -right-2 rotate-12" />
              </button>
            ))}
          </div>
        </div>

        {trendingSongs.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-white mb-4">
              Trending Right Now
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {trendingSongs.slice(0, 5).map((song) => (
                <SongCard
                  key={song.id}
                  song={song}
                  isCurrent={currentSong?.id === song.id}
                  isPlaying={isPlaying}
                  isLoadingAudio={isLoadingAudio}
                  isLiked={likedIds.includes(song.id)}
                  playlists={playlists}
                  onPlayToggle={(s) => onPlayToggle(s, trendingSongs)}
                  onToggleLike={onToggleLike}
                  onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                  onAddToPlaylist={onAddToPlaylist}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // HOME VIEW (Default — Real Trending Songs & Popular Artists)
  return (
    <div className="bg-gradient-to-b from-[#1DB954]/15 via-[#121212] to-[#121212] px-4 sm:px-6 py-5 space-y-8">
      {/* Greeting & Quick Access */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {getGreeting()}
          </h1>
          <span className="text-xs font-medium text-[#1DB954] bg-[#1DB954]/10 border border-[#1DB954]/25 px-3 py-1 rounded-full">
            Live Audio-Only Stream · Ad-Free
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'liked' })}
            className="group flex items-center gap-3 bg-[#242424]/80 hover:bg-[#2E2E2E] rounded-lg overflow-hidden pr-3 transition-colors cursor-pointer text-left"
          >
            <div className="w-14 h-14 bg-gradient-to-br from-[#450af5] to-[#c4efd9] flex items-center justify-center shrink-0">
              <Heart className="w-6 h-6 text-white fill-white" />
            </div>
            <span className="font-bold text-sm text-white truncate flex-1">
              Liked Songs
            </span>
          </button>

          {playlists.slice(0, 3).map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigate({ type: 'playlist', id: pl.id })}
              className="group flex items-center gap-3 bg-[#242424]/80 hover:bg-[#2E2E2E] rounded-lg overflow-hidden pr-3 transition-colors cursor-pointer text-left"
            >
              <div
                className="w-14 h-14 flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${pl.accent || '#1DB954'}33` }}
              >
                <ListMusic
                  className="w-6 h-6"
                  style={{ color: pl.accent || '#1DB954' }}
                />
              </div>
              <span className="font-bold text-sm text-white truncate flex-1">
                {pl.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Live Trending Songs Grid */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Trending Songs
          </h2>
          {homeError && (
            <button
              type="button"
              onClick={onRetryHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry loading</span>
            </button>
          )}
        </div>

        {homeLoading && trendingSongs.length === 0 ? (
          <SongSkeletonGrid count={10} />
        ) : homeError && trendingSongs.length === 0 ? (
          <div className="bg-[#181818] border border-white/10 rounded-xl p-6 text-center space-y-3">
            <p className="text-sm text-[#B3B3B3]">
              Could not load trending music ({homeError}).
            </p>
            <button
              type="button"
              onClick={onRetryHome}
              className="px-4 py-2 rounded-full bg-[#1DB954] text-black text-xs font-bold cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {trendingSongs.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                isCurrent={currentSong?.id === song.id}
                isPlaying={isPlaying}
                isLoadingAudio={isLoadingAudio}
                isLiked={likedIds.includes(song.id)}
                playlists={playlists}
                onPlayToggle={(s) => onPlayToggle(s, trendingSongs)}
                onToggleLike={onToggleLike}
                onSelectArtist={(id) => onNavigate({ type: 'artist', id })}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {/* Popular Artists Section */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Popular Artists
          </h2>
          {popularArtists.length > 0 && (
            <span className="text-xs font-semibold text-[#B3B3B3]">
              {popularArtists.length} featured artists
            </span>
          )}
        </div>

        {homeLoading && popularArtists.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl p-4 bg-[#181818] border border-white/5 animate-pulse"
              >
                <div className="aspect-square w-full rounded-full bg-[#282828] mb-3" />
                <div className="h-3.5 bg-[#282828] rounded w-3/4 mb-1.5" />
                <div className="h-3 bg-[#282828] rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {popularArtists.map((artist) => (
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
    </div>
  );
}

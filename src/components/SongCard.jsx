import React, { useState } from 'react';
import { Play, Pause, Heart, ListPlus, Check, Loader2 } from 'lucide-react';
import { formatTime } from '../data/musicData';

export default function SongCard({
  song,
  isCurrent,
  isPlaying,
  isLoadingAudio,
  isLiked,
  playlists,
  onPlayToggle,
  onToggleLike,
  onSelectArtist,
  onAddToPlaylist,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [addedId, setAddedId] = useState(null);

  const handleAdd = (e, playlistId) => {
    e.stopPropagation();
    onAddToPlaylist(playlistId, song);
    setAddedId(playlistId);
    setTimeout(() => {
      setAddedId(null);
      setMenuOpen(false);
    }, 650);
  };

  return (
    <div
      onClick={() => onPlayToggle(song)}
      className={`group relative rounded-xl p-3 sm:p-3.5 transition-all duration-200 cursor-pointer border ${
        isCurrent
          ? 'bg-[#242424] border-[#1DB954]/40 shadow-lg shadow-black/40'
          : 'bg-[#181818] hover:bg-[#242424] border-white/5 hover:border-white/10'
      }`}
    >
      {/* Album Art */}
      <div className="relative aspect-square w-full rounded-lg overflow-hidden mb-3 shadow-lg bg-[#121212]">
        <img
          src={song.cover}
          alt={`${song.title} album art`}
          loading="lazy"
          onError={(e) => {
            const fb = `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`;
            if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />

        {/* Playing Equalizer Badge */}
        {isCurrent && isPlaying && !isLoadingAudio && (
          <div className="absolute top-2.5 left-2.5 bg-black/75 backdrop-blur-xs px-2 py-1 rounded-full flex items-end gap-0.5 h-6">
            <span className="w-0.5 h-3 bg-[#1DB954] rounded-full animate-eq-1" />
            <span className="w-0.5 h-3.5 bg-[#1DB954] rounded-full animate-eq-2" />
            <span className="w-0.5 h-2.5 bg-[#1DB954] rounded-full animate-eq-3" />
          </div>
        )}

        {/* Green Play/Pause Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlayToggle(song);
          }}
          aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
          className={`absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-xl shadow-black/60 transition-all duration-200 hover:scale-105 cursor-pointer ${
            isCurrent
              ? 'opacity-100 translate-y-0'
              : 'opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
          }`}
        >
          {isCurrent && isLoadingAudio ? (
            <Loader2 className="w-5 h-5 animate-spin text-black" />
          ) : isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 fill-black" />
          ) : (
            <Play className="w-5 h-5 fill-black ml-0.5" />
          )}
        </button>
      </div>

      {/* Metadata */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-semibold text-sm truncate ${
              isCurrent ? 'text-[#1DB954]' : 'text-white'
            }`}
          >
            {song.title}
          </h3>
          {song.duration > 0 && (
            <span className="text-[11px] text-[#B3B3B3] shrink-0 pt-0.5 tabular-nums">
              {formatTime(song.duration)}
            </span>
          )}
        </div>

        {song.artistId ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectArtist(song.artistId);
            }}
            className="text-xs text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full mt-0.5 text-left cursor-pointer"
          >
            {song.artist}
          </button>
        ) : (
          <p className="text-xs text-[#B3B3B3] truncate mt-0.5">{song.artist}</p>
        )}
      </div>

      {/* Card Footer Quick Actions */}
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/5">
        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/5 text-[#B3B3B3] truncate max-w-[110px]">
          {song.album && song.album !== 'Single' ? song.album : song.genre || 'Audio'}
        </span>

        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(song);
            }}
            aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            className="p-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                isLiked ? 'text-[#1DB954] fill-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            aria-label="Add to playlist"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 bottom-8 z-30 w-48 bg-[#282828] border border-white/10 rounded-lg shadow-2xl p-1.5 text-xs"
            >
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#B3B3B3]">
                Add to playlist
              </p>
              {playlists.length === 0 ? (
                <p className="px-2 py-1.5 text-[#B3B3B3]">No playlists created</p>
              ) : (
                playlists.map((pl) => {
                  const alreadyIn = pl.songIds.includes(song.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={(e) => handleAdd(e, pl.id)}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-white/10 text-left text-white cursor-pointer"
                    >
                      <span className="truncate">{pl.name}</span>
                      {(alreadyIn || addedId === pl.id) && (
                        <Check className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

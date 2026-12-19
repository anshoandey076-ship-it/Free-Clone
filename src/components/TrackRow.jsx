import React from 'react';
import { Play, Pause, Heart, Trash2, Plus, Loader2 } from 'lucide-react';
import { formatTime } from '../data/musicData';

export default function TrackRow({
  song,
  index,
  isCurrent,
  isPlaying,
  isLoadingAudio,
  isLiked,
  onPlayToggle,
  onToggleLike,
  onSelectArtist,
  onRemoveFromPlaylist,
  onAddToPlaylist,
}) {
  return (
    <div
      onClick={() => onPlayToggle(song)}
      className={`group grid grid-cols-[28px_1fr_auto] sm:grid-cols-[36px_1.5fr_1fr_auto] items-center gap-3 px-3 py-2 rounded-lg transition-colors cursor-pointer ${
        isCurrent ? 'bg-[#282828]' : 'hover:bg-white/5'
      }`}
    >
      {/* Index / Play toggle / Equalizer */}
      <div className="flex items-center justify-center text-sm text-[#B3B3B3]">
        {isCurrent && isLoadingAudio ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#1DB954]" />
        ) : isCurrent && isPlaying ? (
          <div className="flex items-end gap-0.5 h-3.5 group-hover:hidden">
            <span className="w-0.5 h-2.5 bg-[#1DB954] rounded-full animate-eq-1" />
            <span className="w-0.5 h-3.5 bg-[#1DB954] rounded-full animate-eq-2" />
            <span className="w-0.5 h-2 bg-[#1DB954] rounded-full animate-eq-3" />
          </div>
        ) : (
          <span
            className={`group-hover:hidden tabular-nums ${
              isCurrent ? 'text-[#1DB954] font-semibold' : ''
            }`}
          >
            {index + 1}
          </span>
        )}
        {!isLoadingAudio && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlayToggle(song);
            }}
            aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
            className="hidden group-hover:flex items-center justify-center text-white cursor-pointer"
          >
            {isCurrent && isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white" />
            )}
          </button>
        )}
      </div>

      {/* Cover + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={song.cover}
          alt={song.title}
          loading="lazy"
          onError={(e) => {
            const fb = `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`;
            if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
          }}
          className="w-10 h-10 rounded object-cover shrink-0 bg-[#181818]"
        />
        <div className="min-w-0">
          <p
            className={`text-sm font-medium truncate ${
              isCurrent ? 'text-[#1DB954]' : 'text-white'
            }`}
          >
            {song.title}
          </p>
          {song.artistId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectArtist(song.artistId);
              }}
              className="text-xs text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full text-left cursor-pointer"
            >
              {song.artist}
            </button>
          ) : (
            <p className="text-xs text-[#B3B3B3] truncate">{song.artist}</p>
          )}
        </div>
      </div>

      {/* Album (hidden on narrow mobile) */}
      <div className="hidden sm:block text-xs text-[#B3B3B3] truncate">
        {song.album || 'YouTube Music'}
      </div>

      {/* Actions + Duration */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(song);
          }}
          aria-label={isLiked ? 'Unlike song' : 'Like song'}
          className="p-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              isLiked ? 'text-[#1DB954] fill-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'
            }`}
          />
        </button>

        {onAddToPlaylist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToPlaylist(song);
            }}
            title="Add to playlist"
            aria-label="Add to playlist"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#1DB954] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}

        {onRemoveFromPlaylist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFromPlaylist(song.id);
            }}
            title="Remove from playlist"
            aria-label="Remove from playlist"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-red-400 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <span className="text-xs text-[#B3B3B3] tabular-nums w-10 text-right">
          {song.duration > 0 ? formatTime(song.duration) : '--:--'}
        </span>
      </div>
    </div>
  );
}

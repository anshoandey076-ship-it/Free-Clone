import React from 'react';
import { Play, Pause, Heart, Loader2 } from 'lucide-react';
import { formatTime } from '../data/musicData';
import SongContextMenu from './SongContextMenu';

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
  onAddToQueue,
  onPlayNext,
}) {
  return (
    <div
      onClick={() => onPlayToggle(song)}
      className={`group relative rounded-md p-[16px] transition-colors duration-200 cursor-pointer ${
        isCurrent
          ? 'bg-[#242424] ring-1 ring-[#1ED760]/40'
          : 'bg-[#1C1C1C] hover:bg-[#242424]'
      }`}
    >
      {/* Album Art */}
      <div className="relative aspect-square w-full rounded-md overflow-hidden mb-3 bg-[#121212]">
        <img
          src={song.cover}
          alt={`${song.title} album art`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!e.currentTarget.dataset.fallback) {
              e.currentTarget.dataset.fallback = '1';
              e.currentTarget.src = `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`;
            } else {
              e.currentTarget.style.visibility = 'hidden';
            }
          }}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
        />

        {/* Subtle bottom vignette so play button stays crisp */}
        <div
          className={`absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent transition-opacity duration-200 ${
            isCurrent ? 'opacity-100' : 'opacity-60 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        />

        {/* Playing Equalizer Badge */}
        {isCurrent && isPlaying && !isLoadingAudio && (
          <div className="absolute top-2 left-2 bg-[#121212]/90 border border-[#1ED760]/40 px-2 py-1 rounded-full flex items-end gap-0.5 h-6">
            <span className="w-0.5 h-3 bg-[#1ED760] rounded-full animate-eq-1" />
            <span className="w-0.5 h-3.5 bg-[#1ED760] rounded-full animate-eq-2" />
            <span className="w-0.5 h-2.5 bg-[#1ED760] rounded-full animate-eq-3" />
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
          className={`absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1ED760] text-[#000000] flex items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer btn-lift btn-press btn-focus ${
            isCurrent
              ? 'opacity-100 translate-y-0'
              : 'opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
          }`}
        >
          {isCurrent && isLoadingAudio ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#000000]" />
          ) : isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 fill-[#000000]" />
          ) : (
            <Play className="w-5 h-5 fill-[#000000] ml-0.5" />
          )}
        </button>
      </div>

      {/* Metadata */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`text-label-md font-label font-spotify-ui text-[13.5px] leading-snug truncate ${
              isCurrent ? 'text-[#1ED760]' : 'text-white'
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
            className="text-xs text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full mt-0.5 text-left cursor-pointer btn-lift btn-press btn-focus"
          >
            {song.artist}
          </button>
        ) : (
          <p className="text-xs text-[#B3B3B3] truncate mt-0.5">{song.artist}</p>
        )}
      </div>

      {/* Card Footer Quick Actions */}
      <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-[#7C7C7C]/20">
        <span className="chip min-w-0 overflow-hidden whitespace-nowrap text-ellipsis block flex-1 max-w-[96px]">
          {song.album && song.album !== 'Single' ? song.album : song.genre || 'Audio'}
        </span>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(song);
            }}
            aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            className="p-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <Heart
              className={`w-4 h-4 transition-transform active:scale-125 ${
                isLiked
                  ? 'text-[#1ED760] fill-[#1ED760]'
                  : 'text-[#B3B3B3] hover:text-white'
              }`}
            />
          </button>

          <SongContextMenu
            song={song}
            isLiked={isLiked}
            playlists={playlists}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
            onAddToPlaylist={onAddToPlaylist}
            onSelectArtist={onSelectArtist}
            onToggleLike={onToggleLike}
          />
        </div>
      </div>
    </div>
  );
}




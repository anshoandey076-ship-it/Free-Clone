import React from 'react';
import { Play, Pause, Loader2 } from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import SongContextMenu from './SongContextMenu';
import { LiquidHeartButton, SpotlightCard, TitleLikeMorph } from './MotionPrimitives';
import { PlusPlaylistButton } from './PlaylistSuggestPopover';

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
  onOpenCreatePlaylist,
}) {
  return (
    <SpotlightCard
      tilt
      onClick={() => onPlayToggle(song)}
      className={`group relative rounded-md p-3 transition-colors duration-200 cursor-pointer ${
        isCurrent
          ? 'bg-[#242424] ring-1 ring-[#1ED760]/40'
          : 'bg-[#1C1C1C] hover:bg-[#242424]'
      }`}
    >
      {/* Album Art */}
      <div className="relative aspect-square w-full rounded-md overflow-hidden mb-2.5 bg-[#121212]">
        <img
          src={toWebpThumb(song.cover, 226)}
          alt={`${song.title} album art`}
          width={226}
          height={226}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!e.currentTarget.dataset.fallback) {
              e.currentTarget.dataset.fallback = '1';
              e.currentTarget.src = getFallbackThumb(song.id);
            } else {
              e.currentTarget.style.visibility = 'hidden';
            }
          }}
          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ease-out"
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
          className={`absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#1ED760] text-[#000000] flex items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer btn-lift btn-press btn-focus ${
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
          <div className="flex items-start gap-1 min-w-0 flex-1">
            <h3
              className={`text-label-md font-label font-spotify-ui text-[13px] leading-tight truncate ${
                isCurrent ? 'text-[#1ED760]' : 'text-white'
              }`}
            >
              {song.title}
            </h3>
            <TitleLikeMorph liked={isLiked} onLike={() => onToggleLike(song)} />
          </div>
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
      <div className="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-[#7C7C7C]/20">
        <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis block flex-1 text-[11px] text-[#B3B3B3]">
          {song.album && song.album !== 'Single' && song.album !== 'YouTube Music'
            ? song.album
            : ''}
        </span>

        <div className="flex items-center gap-0.5 shrink-0">
          <LiquidHeartButton
            active={isLiked}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(song);
            }}
            activeLabel="Remove from Liked Songs"
            inactiveLabel="Add to Liked Songs"
            className={`p-1.5 rounded-full hover:bg-white/10 cursor-pointer btn-lift btn-focus ${
              isLiked ? 'text-[#1ED760]' : 'text-[#B3B3B3] hover:text-white'
            }`}
          />

          <PlusPlaylistButton
            song={song}
            playlists={playlists}
            onAdd={(playlistId, s) => onAddToPlaylist?.(playlistId, s)}
            onOpenCreate={onOpenCreatePlaylist}
            title="Add to playlist"
            className="p-1.5"
          />

          <SongContextMenu
            song={song}
            isLiked={isLiked}
            playlists={playlists}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
            onAddToPlaylist={onAddToPlaylist}
            onSelectArtist={onSelectArtist}
            onToggleLike={onToggleLike}
            onOpenCreatePlaylist={onOpenCreatePlaylist}
          />
        </div>
      </div>
    </SpotlightCard>
  );
}




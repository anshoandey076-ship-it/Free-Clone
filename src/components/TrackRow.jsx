import React from 'react';
import { Play, Pause, Trash2, Loader2, ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import SongContextMenu from './SongContextMenu';
import { LiquidHeartButton } from './MotionPrimitives';
import { PlusPlaylistButton } from './PlaylistSuggestPopover';

export default function TrackRow({
  song,
  index,
  isCurrent,
  isPlaying,
  isLoadingAudio,
  isLiked,
  playlists = [],
  onPlayToggle,
  onToggleLike,
  onSelectArtist,
  onRemoveFromPlaylist,
  onAddToPlaylist,
  onAddToQueue,
  onPlayNext,
  onAddSongToPlaylistMenu,
  onOpenCreatePlaylist,
  onMoveUp,
  onMoveDown,
  draggable = false,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) {
  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={() => onPlayToggle(song)}
      className={`group grid grid-cols-[28px_1fr_auto] sm:grid-cols-[36px_1.5fr_1fr_auto] items-center gap-3 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer border ${
        isDragOver
          ? 'border-[#1ED760] bg-[#1ED760]/10'
          : isCurrent
          ? 'bg-[#242424] text-white border-[#1ED760]/30 shadow-[inset_2px_0_0_0_#1ED760]'
          : 'border-transparent hover:bg-[#242424]'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      {/* Index / Play toggle / Equalizer */}
      <div className="flex items-center justify-center text-sm text-[#B3B3B3]">
        {isCurrent && isLoadingAudio ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#1ED760]" />
        ) : isCurrent && isPlaying ? (
          <div className="flex items-end gap-0.5 h-3.5 group-hover:hidden">
            <span className="w-0.5 h-2.5 bg-[#1ED760] rounded-full animate-eq-1" />
            <span className="w-0.5 h-3.5 bg-[#1ED760] rounded-full animate-eq-2" />
            <span className="w-0.5 h-2 bg-[#1ED760] rounded-full animate-eq-3" />
          </div>
        ) : (
          <span
            className={`group-hover:hidden tabular-nums ${
              isCurrent ? 'text-[#1ED760] font-bold' : ''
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
            className="hidden group-hover:flex items-center justify-center p-1.5 rounded-full bg-[#1ED760] text-[#000000] cursor-pointer btn-lift btn-press btn-focus"
          >
            {isCurrent && isPlaying ? (
              <Pause className="w-4 h-4 fill-[#000000]" />
            ) : (
              <Play className="w-4 h-4 fill-[#000000]" />
            )}
          </button>
        )}
      </div>

      {/* Cover + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={toWebpThumb(song.cover, 96)}
          alt={song.title}
          width={40}
          height={40}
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
          className="w-10 h-10 rounded-sm object-cover shrink-0 bg-[#121212]"
        />
        <div className="min-w-0">
          <p
            className={`text-sm font-semibold truncate ${
              isCurrent ? 'text-[#1ED760]' : 'text-white'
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
              className="text-xs text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full text-left cursor-pointer btn-lift btn-press btn-focus"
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
      <div className="flex items-center gap-0.5 sm:gap-1.5">
        <LiquidHeartButton
          active={isLiked}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(song);
          }}
          activeLabel="Unlike song"
          inactiveLabel="Like song"
          className={`p-1.5 rounded-full hover:bg-white/10 cursor-pointer btn-lift btn-focus ${
            isLiked ? 'text-[#1ED760]' : 'text-[#B3B3B3] hover:text-white'
          }`}
        />

        {onAddSongToPlaylistMenu && (
          <PlusPlaylistButton
            song={song}
            playlists={playlists}
            onAdd={(playlistId, s) => onAddSongToPlaylistMenu(playlistId, s)}
            onOpenCreate={onOpenCreatePlaylist}
            title="Add to playlist"
            className="p-1.5"
          />
        )}

        {draggable && (
          <span
            className="hidden sm:inline-flex text-[#7C7C7C] group-hover:text-[#B3B3B3] cursor-grab active:cursor-grabbing"
            title="Drag to reorder"
            aria-hidden="true"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
        )}

        {onMoveUp && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp();
            }}
            title="Move track up"
            aria-label={`Move ${song.title} up`}
            className="hidden sm:inline-flex p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        )}

        {onMoveDown && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown();
            }}
            title="Move track down"
            aria-label={`Move ${song.title} down`}
            className="hidden sm:inline-flex p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <ArrowDown className="w-3.5 h-3.5" />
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
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#FF4D4D] hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <SongContextMenu
          song={song}
          isLiked={isLiked}
          playlists={playlists}
          onAddToQueue={onAddToQueue}
          onPlayNext={onPlayNext}
          onAddToPlaylist={onAddSongToPlaylistMenu}
          onSelectArtist={onSelectArtist}
          onToggleLike={onToggleLike}
          onOpenCreatePlaylist={onOpenCreatePlaylist}
        />

        <span className="text-xs text-[#B3B3B3] tabular-nums w-10 text-right">
          {song.duration > 0 ? formatTime(song.duration) : '--:--'}
        </span>
      </div>
    </div>
  );
}

import React from 'react';
import {
  X,
  Heart,
  Play,
  Pause,
  BadgeCheck,
  ListMusic,
  Disc3,
  Clock,
  Sparkles,
  Mic2,
} from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';

export default function NowPlayingPanel({
  isOpen,
  onClose,
  currentSong,
  nextSong,
  isPlaying,
  isLiked,
  artistInfo,
  onTogglePlay,
  onToggleLike,
  onSelectArtist,
  onPlaySong,
  onOpenQueue,
  onOpenLyrics,
}) {
  if (!isOpen) return null;

  return (
    <aside
      aria-label="Now playing view"
      className="hidden lg:flex w-[300px] xl:w-[332px] shrink-0 flex-col h-full p-2.5 pl-0 bg-[#121212] select-none"
    >
      <div className="flex-1 bg-[#1C1C1C] rounded-md border border-[#7C7C7C]/20 flex flex-col min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06]">
          <span className="text-sm font-bold text-white truncate">
            {currentSong ? currentSong.album && currentSong.album !== 'Single' ? currentSong.album : 'Now Playing' : 'Now Playing'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Now Playing panel"
            className="p-1.5 rounded-full text-[#A7A7A7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!currentSong ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[#A7A7A7]">
            <Disc3 className="w-12 h-12 text-white/15 mb-3" />
            <p className="text-sm font-semibold text-white/80">Nothing playing</p>
            <p className="text-xs mt-1">Select any song to view artwork, artist details, and queue.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Big Cover Art */}
            <div
              onClick={onTogglePlay}
              className="group relative aspect-square w-full rounded-md overflow-hidden bg-[#121212] cursor-pointer"
            >
              <img
                src={toWebpThumb(currentSong.cover, 360)}
                alt={currentSong.title}
                width={300}
                height={300}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const fb = getFallbackThumb(currentSong.id);
                  if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-[#1ED760] text-black flex items-center justify-center">
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-black" />
                  ) : (
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  )}
                </div>
              </div>
            </div>

            {/* Song Title & Artist */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-white leading-tight truncate">
                  {currentSong.title}
                </h2>
                {currentSong.artistId ? (
                  <button
                    type="button"
                    onClick={() => onSelectArtist(currentSong.artistId)}
                    className="text-sm text-[#A7A7A7] hover:text-white hover:underline truncate block max-w-full mt-0.5 text-left cursor-pointer"
                  >
                    {currentSong.artist}
                  </button>
                ) : (
                  <p className="text-sm text-[#A7A7A7] truncate mt-0.5">
                    {currentSong.artist}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onToggleLike(currentSong)}
                aria-label={isLiked ? 'Unlike song' : 'Like song'}
                className="p-2 rounded-full hover:bg-white/10 transition-colors shrink-0 cursor-pointer btn-lift btn-press btn-focus"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isLiked ? 'text-[#1ED760] fill-[#1ED760]' : 'text-[#A7A7A7] hover:text-white'
                  }`}
                />
              </button>
            </div>

            {/* About the Artist Card */}
            <div className="rounded-xl bg-[#1E1E1E] border border-white/[0.06] overflow-hidden">
              <div className="p-3.5 flex items-center gap-3">
                {artistInfo?.avatar ? (
                  <img
                    src={toWebpThumb(artistInfo.avatar, 96)}
                    alt={currentSong.artist}
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover bg-[#282828] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#1ED760]/30 to-[#282828] flex items-center justify-center font-bold text-white shrink-0">
                    {(currentSong.artist || '?').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A7A7A7]">
                    About the artist
                  </p>
                  <div className="flex items-center gap-1 min-w-0 mt-0.5">
                    <p className="text-sm font-bold text-white truncate">
                      {artistInfo?.name || currentSong.artist}
                    </p>
                    <BadgeCheck className="w-3.5 h-3.5 text-[#1ED760] shrink-0" />
                  </div>
                </div>
              </div>
              <div className="px-3.5 pb-3.5 flex items-center justify-between gap-2 text-xs text-[#A7A7A7]">
                <span className="truncate">
                  {artistInfo?.monthlyListeners || 'YouTube Music Artist'}
                </span>
                {currentSong.artistId && (
                  <button
                    type="button"
                    onClick={() => onSelectArtist(currentSong.artistId)}
                    className="px-3 py-1 rounded-full border border-white/20 hover:border-white text-white text-[11px] font-semibold shrink-0 cursor-pointer transition-colors btn-lift btn-press btn-focus"
                  >
                    View Artist
                  </button>
                )}
              </div>
            </div>

            {/* Credits Card */}
            <div className="rounded-xl bg-[#1E1E1E] border border-white/[0.06] p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1ED760]" />
                <p className="text-xs font-bold text-white">Credits & Info</p>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A7A7A7]">Primary Artist</span>
                <span className="text-white font-medium truncate max-w-[155px]">
                  {currentSong.artist}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A7A7A7]">Album</span>
                <span className="text-white font-medium truncate max-w-[155px]">
                  {currentSong.album || 'Single'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-xs">
                <span className="text-[#A7A7A7] flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Duration
                </span>
                <span className="text-white font-medium tabular-nums">
                  {currentSong.duration > 0 ? formatTime(currentSong.duration) : 'Live'}
                </span>
              </div>
              {onOpenLyrics && (
                <button
                  type="button"
                  onClick={onOpenLyrics}
                  className="w-full mt-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.06] text-xs font-semibold text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
                >
                  <Mic2 className="w-3.5 h-3.5 text-[#1ED760]" />
                  <span>Open Synced Lyrics</span>
                </button>
              )}
            </div>

            {/* Next in Queue Card */}
            <div className="rounded-xl bg-[#1E1E1E] border border-white/[0.06] p-3.5">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-bold text-white">Next in queue</p>
                <button
                  type="button"
                  onClick={onOpenQueue}
                  className="text-[11px] font-semibold text-[#1ED760] hover:underline cursor-pointer btn-lift btn-press btn-focus"
                >
                  Open queue
                </button>
              </div>
              {nextSong ? (
                <button
                  type="button"
                  onClick={() => onPlaySong(nextSong)}
                  className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-left cursor-pointer group btn-lift btn-press btn-focus"
                >
                  <img
                    src={toWebpThumb(nextSong.cover, 96)}
                    alt={nextSong.title}
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fb = getFallbackThumb(nextSong.id);
                      if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                    }}
                    className="w-10 h-10 rounded-md object-cover bg-[#282828] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white group-hover:text-[#1ED760] truncate">
                      {nextSong.title}
                    </p>
                    <p className="text-[11px] text-[#A7A7A7] truncate">
                      {nextSong.artist}
                    </p>
                  </div>
                  <ListMusic className="w-4 h-4 text-[#A7A7A7] shrink-0" />
                </button>
              ) : (
                <p className="text-xs text-[#A7A7A7]">
                  End of queue — add more tracks to keep playing.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}





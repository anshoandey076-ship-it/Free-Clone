import React, { useRef, useEffect, useState } from 'react';
import { X, Heart, ListMusic, Share2, Repeat, Repeat1, Shuffle, Mic, Volume2, VolumeX, ChevronDown, ChevronUp, Moon, Trash2, Play } from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import { LiquidHeartButton } from './MotionPrimitives';

function formatSleepTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function NowPlayingFullscreen({
  isOpen,
  currentSong,
  isPlaying,
  isLoadingAudio,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  repeatMode,
  isLiked,
  upNext = [],
  onPlayUpNext,
  onRemoveUpNext,
  sleepTimerActive = false,
  sleepTimerRemaining = 0,
  onStartSleepTimer,
  onCancelSleepTimer,
  onClose,
  onCollapse,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onSelectArtist,
  onOpenEqualizer,
  onShare,
}) {
  const progressRef = useRef(null);
  const upNextRef = useRef(null);
  const sleepRef = useRef(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const [theme, setTheme] = useState('dark');

  const effectiveDuration = duration || currentSong?.duration || 0;
  const safeMax = effectiveDuration > 0 ? effectiveDuration : 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeMax) * 100));

  useEffect(() => {
    if (progressRef.current) {
      progressRef.current.style.setProperty('--progress', `${progressPct}%`);
    }
  }, [progressPct]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') onCollapse();
    if (e.key === 'ArrowLeft') onSeek(currentTime - 5);
    if (e.key === 'ArrowRight') onSeek(currentTime + 5);
    if (e.key === 'ArrowUp') onVolumeChange(Math.min(1, volume + 0.05));
    if (e.key === 'ArrowDown') onVolumeChange(Math.max(0, volume - 0.05));
    if (e.code === 'Space' && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      onTogglePlay();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentTime, volume, onCollapse, onSeek, onVolumeChange, onTogglePlay]);

  if (!isOpen || !currentSong) return null;

  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;

  const scrollToUpNext = () =>
    upNextRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const scrollToSleep = () =>
    sleepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0a0a0a] flex flex-col animate-fullscreen-enter"
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
    >
      {/* Background Artwork */}
      <div className="absolute inset-0 -z-10">
        <img
          src={toWebpThumb(currentSong.cover, 480)}
          alt=""
          aria-hidden="true"
          width={480}
          height={480}
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/80 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(29,185,84,0.15)_0%,_transparent_70%)]" />
      </div>

      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-4 z-10">
        <div className="flex items-center gap-1">
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-colors btn-lift btn-press btn-focus"
            aria-label="Close now playing"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
          <button
            onClick={onCollapse}
            className="p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-colors btn-lift btn-press btn-focus"
            aria-label="Switch to dynamic island"
            title="Switch to dynamic island"
          >
            <ChevronDown className="w-6 h-6 translate-y-1" />
          </button>
        </div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#B3B3B3]">Now Playing</h2>
        <button
          onClick={scrollToUpNext}
          className="p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-colors btn-lift btn-press btn-focus"
          aria-label="Go to Up Next"
          title="Up Next"
        >
          <ListMusic className="w-6 h-6" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden z-[1]">
        {/* Artwork */}
        <div className="flex items-center justify-center px-8 pt-4 pb-4">
          <div className="relative w-full max-w-xs aspect-square">
            <img
              src={toWebpThumb(currentSong.cover, 480)}
              alt={currentSong.title}
              width={320}
              height={320}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const fb = getFallbackThumb(currentSong.id);
                if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
              }}
              className="w-full h-full rounded-md object-cover shadow-2xl"
            />
            {isPlaying && !isLoadingAudio && (
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-[#1ED760]/20 to-transparent pointer-events-none" />
            )}
          </div>
        </div>

        {/* Track Info */}
        <div className="px-6 pb-4 text-center space-y-2">
          {currentSong.artistId && (
            <button
              onClick={() => onSelectArtist(currentSong.artistId)}
              className="text-xs font-semibold text-[#1ED760] hover:underline"
            >
              {currentSong.artist}
            </button>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {currentSong.title}
          </h1>
          {!currentSong.artistId && (
            <p className="text-lg text-[#B3B3B3]">{currentSong.artist}</p>
          )}
        </div>

        {/* Progress Bar */}
        <div className="px-6 pb-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#B3B3B3] w-12 text-right">
              {formatTime(currentTime)}
            </span>
            <div
              ref={progressRef}
              className="flex-1 h-1.5 rounded-full bg-white/20 relative cursor-pointer slider-group"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = (e.clientX - rect.left) / rect.width;
                onSeek(pct * safeMax);
              }}
              style={{ '--progress': `${progressPct}%` }}
            >
              <div
                className="absolute top-0 left-0 h-full rounded-full bg-[#1ED760]"
                style={{ width: 'var(--progress, 0%)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white shadow-lg transform -translate-x-1/2 pointer-events-none"
                style={{ left: 'var(--progress, 0%)' }}
              />
            </div>
            <span className="text-xs font-mono text-[#B3B3B3] w-12">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Main Controls */}
        <div className="px-6 pb-4 space-y-4">
          <div className="flex items-center justify-center gap-6">
            <button
              onClick={onToggleShuffle}
              className={`p-2 rounded-full transition-colors btn-lift btn-press btn-focus ${
                isShuffle ? 'text-[#1ED760] bg-[#1ED760]/10' : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
              }`}
              aria-label={isShuffle ? 'Shuffle on' : 'Shuffle off'}
            >
              <Shuffle className="w-6 h-6" />
            </button>
            <button
              onClick={onPrev}
              className="p-3 text-[#B3B3B3] hover:text-white transition-colors btn-lift btn-press btn-focus"
              aria-label="Previous"
            >
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6V6zm3.5 6 8.5 6V6l-8.5 6z"/></svg>
            </button>
            <button
              onClick={onTogglePlay}
              disabled={isLoadingAudio}
              className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-2xl hover:scale-105 transition-transform disabled:opacity-50 btn-lift btn-press btn-focus"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoadingAudio ? (
                <svg className="w-7 h-7 animate-spin" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" fill="currentColor"/></svg>
              ) : isPlaying ? (
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
              ) : (
                <svg className="w-7 h-7 ml-1" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              )}
            </button>
            <button
              onClick={onNext}
              className="p-3 text-[#B3B3B3] hover:text-white transition-colors btn-lift btn-press btn-focus"
              aria-label="Next"
            >
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zm10-12v12h2V6h-2z"/></svg>
            </button>
            <button
              onClick={onCycleRepeat}
              className={`p-2 rounded-full transition-colors btn-lift btn-press btn-focus ${
                repeatMode !== 'off' ? 'text-[#1ED760] bg-[#1ED760]/10' : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
              }`}
              aria-label={`Repeat: ${repeatMode}`}
            >
              <RepeatIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Secondary Controls */}
          <div className="flex items-center justify-center gap-4">
            <LiquidHeartButton
              active={isLiked}
              onClick={onToggleLike}
              activeLabel="Unlike"
              inactiveLabel="Like"
              iconClassName="w-6 h-6"
              className={`p-2 rounded-full transition-colors btn-lift btn-press btn-focus ${
                isLiked ? 'text-[#1ED760] bg-[#1ED760]/10' : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
              }`}
            />
            <button
              onClick={onOpenEqualizer}
              className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
              aria-label="Equalizer"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 13a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4z"/><path d="M12 6v12"/><path d="M16 6v8"/></svg>
            </button>
            <button
              onClick={onShare}
              className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
              aria-label="Share"
            >
              <Share2 className="w-6 h-6" />
            </button>
            <button
              onClick={scrollToSleep}
              className={`p-2 rounded-full transition-colors btn-lift btn-press btn-focus ${
                sleepTimerActive ? 'text-[#1ED760] bg-[#1ED760]/10' : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
              }`}
              aria-label="Sleep timer"
              title="Sleep timer"
            >
              <Moon className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Lyrics / Canvas Placeholder */}
        <div className="px-6 pb-6">
          <button
            onClick={() => setShowLyrics(!showLyrics)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white transition-colors btn-lift btn-press btn-focus"
          >
            <Mic className="w-5 h-5" />
            <span>{showLyrics ? 'Hide Lyrics' : 'Show Lyrics'}</span>
            {showLyrics ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>

          {showLyrics && (
            <div className="mt-4 p-4 rounded-xl bg-white/5 border border-white/10 max-h-60 overflow-y-auto">
              <p className="text-center text-[#B3B3B3]">
                Lyrics not available for this track.
              </p>
              <p className="text-center text-xs text-[#B3B3B3] mt-2">
                Synced lyrics will appear here when available.
              </p>
            </div>
          )}
        </div>

        {/* Up Next */}
        <section
          ref={upNextRef}
          className="px-6 pb-5 border-t border-white/10 pt-4 scroll-mt-4"
        >
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-sm font-bold text-white">
              Up Next{upNext.length > 0 ? ` (${upNext.length})` : ''}
            </h3>
            {upNext.length > 0 && (
              <span className="text-[11px] text-[#B3B3B3]">
                Add songs from your library
              </span>
            )}
          </div>

          {upNext.length === 0 ? (
            <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
              <p className="text-xs text-[#B3B3B3]">
                Up next is empty. Add songs from your library to keep the music going.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {upNext.map((song, idx) => (
                <div
                  key={song.id || idx}
                  className="group flex items-center gap-3 p-1.5 rounded-lg hover:bg-white/5 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onPlayUpNext?.(song)}
                    className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 flex-shrink-0 cursor-pointer btn-lift btn-press btn-focus"
                    aria-label={`Play ${song.title} now`}
                  >
                    <img
                      src={toWebpThumb(song.cover, 96)}
                      alt=""
                      width={44}
                      height={44}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const fb = getFallbackThumb(song.id);
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                      }}
                    />
                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Play className="w-5 h-5 text-white fill-white" />
                    </span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{song.title}</p>
                    <p className="text-xs text-[#B3B3B3] truncate">{song.artist}</p>
                  </div>
                  {onRemoveUpNext && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveUpNext(song);
                      }}
                      className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#FF4D4D] hover:bg-white/10 transition-colors shrink-0 cursor-pointer btn-lift btn-press btn-focus"
                      aria-label={`Remove ${song.title} from Up Next`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sleep Timer (inline) */}
        <section
          ref={sleepRef}
          className="px-6 pb-10 border-t border-white/10 pt-4 scroll-mt-4"
        >
          {sleepTimerActive ? (
            <div className="flex items-center justify-between rounded-xl bg-[#1ED760]/10 border border-[#1ED760]/30 p-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Moon className="w-4 h-4 text-[#1ED760] shrink-0" />
                <p className="text-xs text-white truncate">
                  Sleep in{' '}
                  <span className="font-mono text-[#1ED760] tabular-nums">
                    {formatSleepTime(sleepTimerRemaining)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onCancelSleepTimer}
                className="text-xs font-semibold text-white hover:text-[#FF4D4D] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors shrink-0 cursor-pointer btn-lift btn-press btn-focus"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <p className="text-xs font-semibold text-[#B3B3B3] mb-2.5">Sleep timer</p>
              <div className="flex flex-wrap gap-2">
                {[15, 30, 45, 60, 90, 120].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => onStartSleepTimer?.(min)}
                    className="px-3 py-1.5 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-white border border-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                  >
                    {min} min
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onStartSleepTimer?.('custom')}
                  className="px-3 py-1.5 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-[#1ED760] border border-[#1ED760]/50 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                >
                  Custom
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

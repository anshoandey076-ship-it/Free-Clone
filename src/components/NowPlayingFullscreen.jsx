import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import {
  X,
  ListMusic,
  Share2,
  Repeat,
  Repeat1,
  Shuffle,
  Mic,
  ChevronDown,
  ChevronUp,
  Moon,
  Trash2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Loader2,
  SlidersHorizontal,
  Heart,
  Check,
} from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import { fetchTrackLyrics } from '../lib/lyrics';

function formatSleepTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function NowPlayingFullscreen({
  isOpen,
  isCollapsing = false,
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
  const shellRef = useRef(null);
  const chromeRef = useRef(null);
  const artworkBoxRef = useRef(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const [likeBurstKey, setLikeBurstKey] = useState(0);
  const [lyricsState, setLyricsState] = useState({ loading: false, synced: [], plain: '', error: '' });

  useEffect(() => {
    if (!isOpen || !showLyrics || !currentSong) return;
    const controller = new AbortController();
    setLyricsState({ loading: true, synced: [], plain: '', error: '' });
    fetchTrackLyrics(currentSong, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setLyricsState({
          loading: false,
          synced: res.syncedLines || [],
          plain: res.plainLyrics || '',
          error: res.syncedLines?.length || res.plainLyrics ? '' : 'No lyrics found for this track.',
        });
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setLyricsState({ loading: false, synced: [], plain: '', error: 'Could not reach lyrics service.' });
        }
      });
    return () => controller.abort();
  }, [isOpen, showLyrics, currentSong?.id]);

  const effectiveDuration = duration || currentSong?.duration || 0;
  const safeMax = effectiveDuration > 0 ? effectiveDuration : 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeMax) * 100));

  useEffect(() => {
    if (progressRef.current) {
      progressRef.current.style.setProperty('--progress', `${progressPct}%`);
    }
  }, [progressPct]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (document.querySelector('[data-overlay-modal="true"]')) return;
      onCollapse();
    }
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

  // Coordinate-tracked FLIP + clip-path morph directly into the live Dynamic Island pill
  useLayoutEffect(() => {
    if (!isOpen || !isCollapsing) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const shell = shellRef.current;
    const chrome = chromeRef.current;
    const artwork = artworkBoxRef.current;
    if (!shell) return;

    const animations = [];
    const rafId = requestAnimationFrame(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const islandEl = document.querySelector('[data-dynamic-island="true"]');
      const islandArtEl = document.querySelector('[data-island-artwork="true"]');
      const targetRect = islandEl?.getBoundingClientRect() || {
        left: Math.max(12, vw / 2 - 145),
        top: 12,
        width: Math.min(290, vw - 24),
        height: 48,
      };
      const topInset = Math.max(0, targetRect.top);
      const rightInset = Math.max(0, vw - (targetRect.left + targetRect.width));
      const bottomInset = Math.max(0, vh - (targetRect.top + targetRect.height));
      const leftInset = Math.max(0, targetRect.left);

      animations.push(
        shell.animate(
          [
            {
              clipPath: 'inset(0px 0px 0px 0px round 0px)',
              opacity: 1,
              offset: 0,
            },
            {
              clipPath: `inset(${topInset * 0.88}px ${rightInset * 0.88}px ${bottomInset * 0.88}px ${leftInset * 0.88}px round 48px)`,
              opacity: 1,
              offset: 0.62,
            },
            {
              clipPath: `inset(${topInset}px ${rightInset}px ${bottomInset}px ${leftInset}px round 9999px)`,
              opacity: 0,
              offset: 1,
            },
          ],
          {
            duration: 500,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards',
          }
        )
      );

      if (chrome) {
        animations.push(
          chrome.animate(
            [
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              { opacity: 0, transform: 'translate3d(0, -10px, 0)' },
            ],
            {
              duration: 160,
              easing: 'cubic-bezier(0.4, 0, 1, 1)',
              fill: 'forwards',
            }
          )
        );
      }

      if (artwork) {
        const startRect = artwork.getBoundingClientRect();
        const artTarget = islandArtEl?.getBoundingClientRect() || {
          left: targetRect.left + 10,
          top: targetRect.top + (targetRect.height - 32) / 2,
          width: 32,
          height: 32,
        };
        if (startRect.width > 0 && artTarget.width > 0) {
          const dx =
            artTarget.left + artTarget.width / 2 - (startRect.left + startRect.width / 2);
          const dy =
            artTarget.top + artTarget.height / 2 - (startRect.top + startRect.height / 2);
          const scale = artTarget.width / startRect.width;
          animations.push(
            artwork.animate(
              [
                {
                  transform: 'translate3d(0, 0, 0) scale(1)',
                  borderRadius: '6px',
                  opacity: 1,
                  offset: 0,
                },
                {
                  transform: `translate3d(${dx * 0.92}px, ${dy * 0.92}px, 0) scale(${1 - (1 - scale) * 0.92})`,
                  borderRadius: `${Math.round(8 / Math.max(scale, 0.08))}px`,
                  opacity: 1,
                  offset: 0.68,
                },
                {
                  transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
                  borderRadius: `${Math.round(8 / Math.max(scale, 0.08))}px`,
                  opacity: 0,
                  offset: 1,
                },
              ],
              {
                duration: 480,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'forwards',
              }
            )
          );
        }
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      animations.forEach((anim) => anim.cancel());
    };
  }, [isOpen, isCollapsing]);

  if (!isOpen || !currentSong) return null;

  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;

  const scrollBehavior = () =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';

  const scrollToUpNext = () =>
    upNextRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  const scrollToSleep = () =>
    sleepRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });

  return (
    <div
      ref={shellRef}
      className={`fixed inset-0 z-50 bg-[#0a0a0a] flex flex-col overflow-hidden ${
        isCollapsing ? 'pointer-events-none' : 'animate-fullscreen-enter'
      }`}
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
      <div
        ref={chromeRef}
        className="flex items-center justify-between px-4 py-4 z-10 bg-gradient-to-b from-black/75 via-black/40 to-transparent"
      >
        <button
          type="button"
          onClick={onCollapse}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-black/75 hover:bg-black/90 border border-white/25 backdrop-blur-md text-white shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-colors btn-lift btn-press btn-focus"
          aria-label="Switch to dynamic island"
          title="Switch to dynamic island"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
        <h2 className="text-xs font-bold uppercase tracking-wider text-white px-3 py-1 rounded-full bg-black/60 border border-white/15 backdrop-blur-md">
          Now Playing
        </h2>
        <button
          type="button"
          onClick={scrollToUpNext}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-black/75 hover:bg-black/90 border border-white/25 backdrop-blur-md text-white shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-colors btn-lift btn-press btn-focus"
          aria-label="Go to Up Next"
          title="Up Next"
        >
          <ListMusic className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div
        className={`flex-1 ${
          isCollapsing ? 'overflow-visible z-20' : 'overflow-y-auto overflow-x-hidden z-[1]'
        }`}
      >
        {/* Artwork */}
        <div className="flex items-center justify-center px-8 pt-4 pb-4">
          <div ref={artworkBoxRef} className="relative w-full max-w-xs aspect-square overflow-hidden rounded-md">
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

        <div
          className={
            isCollapsing
              ? 'opacity-0 -translate-y-2 transition-[opacity,transform] duration-150 ease-out'
              : ''
          }
        >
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
            <span className="text-xs tabular-nums text-[#B3B3B3] w-12 text-right">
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
            <span className="text-xs tabular-nums text-[#B3B3B3] w-12">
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
              className="p-3 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label="Previous"
            >
              <SkipBack className="w-7 h-7 fill-current" />
            </button>
            <button
              onClick={onTogglePlay}
              disabled={isLoadingAudio}
              data-loading={isLoadingAudio || undefined}
              data-disabled-reason={isLoadingAudio ? 'Loading audio stream…' : undefined}
              title={isLoadingAudio ? 'Loading audio stream…' : isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-xl hover:scale-105 transition-transform disabled:opacity-50 cursor-pointer btn-lift btn-press btn-focus"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoadingAudio ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>
            <button
              onClick={onNext}
              className="p-3 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label="Next"
            >
              <SkipForward className="w-7 h-7 fill-current" />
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
            <button
              type="button"
              onClick={() => {
                if (!isLiked) setLikeBurstKey((k) => k + 1);
                onToggleLike?.(currentSong);
              }}
              aria-label={isLiked ? 'Unlike' : 'Like'}
              aria-pressed={isLiked}
              title={isLiked ? 'Liked (click to unlike)' : 'Like'}
              className={`relative w-10 h-10 flex items-center justify-center rounded-full transition-colors duration-200 btn-lift btn-press btn-focus ${
                isLiked
                  ? 'bg-[#1ED760] text-[#000000] shadow-[0_0_20px_rgba(30,215,96,0.45)] animate-like-pop'
                  : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
              }`}
            >
              {isLiked && likeBurstKey > 0 && (
                <span key={likeBurstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                  <span className="absolute inset-0 rounded-full border-2 border-[#1ED760] animate-like-ring" />
                  {[0, 60, 120, 180, 240, 300].map((deg) => (
                    <span
                      key={deg}
                      className="absolute w-1.5 h-1.5 rounded-full bg-[#1ED760] animate-like-spark"
                      style={{ '--spark-angle': `${deg}deg` }}
                    />
                  ))}
                </span>
              )}
              <span className="relative w-6 h-6 flex items-center justify-center" aria-hidden="true">
                <Heart
                  className={`w-6 h-6 absolute transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isLiked ? 'opacity-0 scale-50 -rotate-12' : 'opacity-100 scale-100 rotate-0'
                  }`}
                />
                <Check
                  className={`w-5 h-5 stroke-[3] absolute transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isLiked ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-0 rotate-45'
                  }`}
                />
              </span>
            </button>
            <button
              onClick={onOpenEqualizer}
              className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label="Equalizer"
            >
              <SlidersHorizontal className="w-6 h-6" />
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
            <div className="mt-4 p-4 rounded-lg bg-white/5 border border-white/10 max-h-60 overflow-y-auto space-y-2">
              {lyricsState.loading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#B3B3B3]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1ED760]" />
                  <span>Loading lyrics...</span>
                </div>
              ) : lyricsState.synced.length > 0 ? (
                lyricsState.synced.map((line, i) => {
                  const active =
                    currentTime + 0.25 >= line.time &&
                    (i === lyricsState.synced.length - 1 || currentTime + 0.25 < lyricsState.synced[i + 1].time);
                  return (
                    <button
                      key={`${line.time}-${i}`}
                      type="button"
                      onClick={() => onSeek(line.time)}
                      className={`block w-full text-left text-sm leading-snug transition-colors cursor-pointer ${
                        active ? 'text-[#1ED760] font-bold' : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })
              ) : lyricsState.plain ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-white/85 leading-relaxed">
                  {lyricsState.plain}
                </pre>
              ) : (
                <p className="text-center text-xs text-[#B3B3B3] py-2">
                  {lyricsState.error || 'No lyrics available for this track.'}
                </p>
              )}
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
                  <span className="text-[#1ED760] tabular-nums">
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
    </div>
  );
}

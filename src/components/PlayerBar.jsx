import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  Volume1,
  VolumeX,
  Heart,
  Loader2,
  ListMusic,
  SlidersHorizontal,
  Share2,
  Moon,
  Mic2,
  PanelRight,
  RotateCcw,
  RotateCw,
  Maximize2,
} from 'lucide-react';
import { formatTime } from '../data/musicData';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import { LiquidHeartButton } from './MotionPrimitives';

const SPEED_OPTIONS = [1, 1.25, 1.5, 2];

export default function PlayerBar({
  currentSong,
  isPlaying,
  isLoadingAudio,
  audioError,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  repeatMode, // 'off' | 'all' | 'one'
  playbackRate = 1,
  isLiked,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onSkipBy,
  onCyclePlaybackRate,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onSelectArtist,
  onOpenQueue,
  onOpenEqualizer,
  onOpenNowPlaying,
  onToggleNowPlayingPanel,
  nowPlayingPanelOpen,
  onToggleLyrics,
  lyricsOpen,
  onOpenShare,
  onOpenSleepTimer,
  queueLength,
  sleepTimerActive,
  sleepTimerRemaining,
}) {
  const isPodcast = currentSong?.type === 'episode';
  const effectiveDuration = duration || currentSong?.duration || 0;
  const safeMax = effectiveDuration > 0 ? effectiveDuration : 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeMax) * 100));
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.round(effectiveVolume * 100);

  const VolumeIcon =
    effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2;

  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;

  return (
    <footer
      aria-label="Music player controls"
      className={`fixed bottom-0 left-0 right-0 z-40 bg-[#121212]/95 backdrop-blur-md border-t px-3 sm:px-5 py-2.5 md:h-[88px] md:py-2 flex flex-col justify-center transition-colors duration-200 ${
        isPlaying ? 'border-white/15' : 'border-white/10'
      }`}
    >
      {/* Desktop 3-column layout */}
      <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] lg:grid-cols-[1fr_1.4fr_1fr] items-center gap-3 lg:gap-4 w-full max-w-[1800px] mx-auto">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          {currentSong ? (
            <>
              <button
                type="button"
                onClick={() => onOpenNowPlaying?.()}
                aria-label="Expand full-screen player"
                title="Full-screen player (F)"
                className="group relative shrink-0 rounded-sm overflow-hidden cursor-pointer btn-press btn-focus"
              >
                <img
                  src={toWebpThumb(currentSong.cover, 96)}
                  alt={currentSong.title}
                  width={48}
                  height={48}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fb = getFallbackThumb(currentSong.id);
                    if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                  }}
                  className={`w-12 h-12 rounded-sm object-cover bg-[#1C1C1C] transition-colors ${
                    isPlaying ? 'ring-1 ring-[#1ED760]/50' : 'ring-1 ring-[#7C7C7C]/20'
                  }`}
                />
                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Maximize2 className="w-3.5 h-3.5 text-white" />
                </span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-[13px] font-semibold leading-tight text-white truncate">
                    {currentSong.title}
                  </p>
                  {isPlaying && !isLoadingAudio && (
                    <span className="flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
                      <span className="w-0.5 h-2.5 bg-[#1ED760] rounded-full animate-eq-1" />
                      <span className="w-0.5 h-3 bg-[#1ED760] rounded-full animate-eq-2" />
                      <span className="w-0.5 h-2 bg-[#1ED760] rounded-full animate-eq-3" />
                    </span>
                  )}
                </div>
                {currentSong.artistId ? (
                  <button
                    type="button"
                    onClick={() => onSelectArtist(currentSong.artistId)}
                    className="text-[11px] leading-tight text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full text-left cursor-pointer btn-lift btn-press btn-focus"
                  >
                    {currentSong.artist}
                  </button>
                ) : (
                  <p className="text-xs text-[#B3B3B3] truncate">
                    {currentSong.artist}
                  </p>
                )}
                {audioError ? (
                  <p className="text-[11px] text-[#FF4D4D] font-medium truncate mt-0.5">
                    Error: {audioError}
                  </p>
                ) : isLoadingAudio ? (
                  <p className="text-[11px] text-[#1ED760] truncate mt-0.5">
                    Loading audio...
                  </p>
                ) : null}
              </div>
              <LiquidHeartButton
                active={isLiked}
                onClick={() => onToggleLike(currentSong)}
                activeLabel="Unlike current song"
                inactiveLabel="Like current song"
                className={`p-2 rounded-full hover:bg-white/10 shrink-0 cursor-pointer btn-lift btn-focus ${
                  isLiked ? 'text-[#1ED760]' : 'text-[#B3B3B3] hover:text-white'
                }`}
              />
            </>
          ) : (
            <div className="flex items-center gap-3 text-xs text-[#B3B3B3]">
              <div className="w-12 h-12 rounded-md bg-[#181818] border border-white/5 shrink-0" />
              <span>Select any song to play audio</span>
            </div>
          )}
        </div>

        {/* Center: Playback Controls & Progress Bar */}
        <div className="flex flex-col items-center gap-2 w-full max-w-xl mx-auto">
          <div className="flex items-center gap-3.5">
            {isPodcast ? (
              <button
                type="button"
                onClick={() => onSkipBy?.(-15)}
                aria-label="Skip back 15 seconds"
                title="Back 15s (J)"
                className="p-1.5 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                title={isShuffle ? 'Shuffle: On' : 'Shuffle: Off'}
                className={`relative p-1.5 transition-colors cursor-pointer btn-lift toggle-squash btn-focus ${
                  isShuffle ? 'text-[#1ED760]' : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <Shuffle className="w-4 h-4" />
                {isShuffle && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ED760]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onPrev}
              disabled={!currentSong}
              data-disabled-reason={!currentSong ? 'Select a track to enable playback' : undefined}
              title={!currentSong ? 'Select a track to enable playback' : 'Previous track'}
              aria-label="Previous track"
              className="p-1.5 text-[#B3B3B3] hover:text-white disabled:opacity-40 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!currentSong}
              data-loading={isLoadingAudio || undefined}
              data-disabled-reason={!currentSong ? 'Select a track to play' : undefined}
              title={!currentSong ? 'Select a track to play' : isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-[#FFFFFF] hover:scale-105 text-[#000000] disabled:opacity-50 flex items-center justify-center transition-transform cursor-pointer disabled:cursor-not-allowed btn-lift toggle-squash btn-focus"
            >
              {isLoadingAudio ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#000000]" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-[#000000]" />
              ) : (
                <Play className="w-4 h-4 fill-[#000000] ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              disabled={!currentSong}
              data-disabled-reason={!currentSong ? 'Select a track to enable playback' : undefined}
              title={!currentSong ? 'Select a track to enable playback' : 'Next track'}
              aria-label="Next track"
              className="p-1.5 text-[#B3B3B3] hover:text-white disabled:opacity-40 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            {isPodcast ? (
              <button
                type="button"
                onClick={() => onSkipBy?.(15)}
                aria-label="Skip forward 15 seconds"
                title="Forward 15s (L)"
                className="p-1.5 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label="Cycle repeat mode"
                title={`Repeat: ${repeatMode}`}
                className={`relative p-1.5 transition-colors cursor-pointer btn-lift toggle-squash btn-focus ${
                  repeatMode !== 'off'
                    ? 'text-[#1ED760]'
                    : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <RepeatIcon className="w-4 h-4" />
                {repeatMode !== 'off' && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ED760]" />
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full slider-group">
            <span className="text-[11px] text-[#B3B3B3] tabular-nums w-9 text-right">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={safeMax}
              step={0.5}
              disabled={!currentSong || effectiveDuration <= 0}
              value={Math.min(currentTime, safeMax)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track progress"
              className="spotify-slider flex-1 h-1.5 rounded-full disabled:opacity-40"
              style={{
                background: `linear-gradient(to right, #1ED760 ${progressPct}%, #4d4d4d ${progressPct}%)`,
              }}
            />
            <span className="text-[11px] text-[#B3B3B3] tabular-nums w-9">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right: Speed (podcast), Sleep Timer, Lyrics, Queue, Now Playing Panel, Volume */}
        <div className="flex items-center justify-end gap-1 lg:gap-2 shrink-0 slider-group">
          {isPodcast && onCyclePlaybackRate && (
            <button
              type="button"
              onClick={onCyclePlaybackRate}
              title={`Playback speed (${SPEED_OPTIONS.join('x, ')}x)`}
              aria-label={`Change playback speed, currently ${playbackRate}x`}
              className="chip bg-[#242424] hover:text-[#1ED760] font-bold cursor-pointer btn-lift btn-press btn-focus"
            >
              {playbackRate}x
            </button>
          )}
          {sleepTimerActive && (
            <button
              type="button"
              onClick={onOpenSleepTimer}
              title="Sleep timer active"
              aria-label="Sleep timer active"
              className="chip text-[#1ED760] font-semibold cursor-pointer tabular-nums btn-lift btn-press btn-focus"
            >
              <Moon className="w-3 h-3" />
              {Math.ceil((sleepTimerRemaining || 0) / 60)}m
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLyrics}
            className={`p-1.5 rounded-full transition-colors cursor-pointer btn-lift btn-press btn-focus ${
              lyricsOpen
                ? 'text-[#1ED760] bg-[#1ED760]/15'
                : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
            }`}
            aria-label="Toggle synced lyrics"
            title="Synced Lyrics (LRCLIB)"
          >
            <Mic2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenQueue}
            className="relative w-8 h-8 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            aria-label={`Queue${queueLength > 0 ? ` (${queueLength})` : ''}`}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
            {queueLength > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1ED760] text-black text-[9px] font-extrabold leading-none flex items-center justify-center tabular-nums">
                {queueLength > 99 ? '99+' : queueLength}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleNowPlayingPanel}
            className={`hidden lg:flex p-1.5 rounded-full transition-colors cursor-pointer btn-lift btn-press btn-focus ${
              nowPlayingPanelOpen
                ? 'text-[#1ED760] bg-[#1ED760]/15'
                : 'text-[#B3B3B3] hover:text-white hover:bg-white/10'
            }`}
            aria-label="Toggle Now Playing sidebar"
            title="Now Playing View"
          >
            <PanelRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenEqualizer}
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            aria-label="Equalizer"
            title="Equalizer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            aria-label="Share"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-1" aria-hidden="true" />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            title="Mute (M)"
            className="p-1.5 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift toggle-squash btn-focus"
          >
            <VolumeIcon className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={effectiveVolume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="spotify-slider w-16 lg:w-20 xl:w-24 h-1.5 rounded-full"
            style={{
              background: `linear-gradient(to right, #1ED760 ${volumePct}%, #4d4d4d ${volumePct}%)`,
            }}
          />
          <span className="hidden lg:inline-block text-[11px] text-[#B3B3B3] tabular-nums w-8 text-right">
            {volumePct}%
          </span>
          <button
            type="button"
            onClick={() => currentSong && onOpenNowPlaying?.()}
            disabled={!currentSong}
            data-disabled-reason={!currentSong ? 'Play a track to open full-screen view' : undefined}
            aria-label="Full-screen player"
            title={!currentSong ? 'Play a track to open full-screen view' : 'Full-screen player (F)'}
            className="hidden md:flex p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed btn-lift btn-press btn-focus"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Compact Player Bar */}
      <div className="flex md:hidden flex-col gap-2 w-full">
        <div className="flex items-center justify-between gap-2.5">
          <div
            onClick={() => currentSong && onOpenNowPlaying?.()}
            className={`flex items-center gap-2.5 min-w-0 flex-1 ${
              currentSong ? 'cursor-pointer' : ''
            }`}
          >
            {currentSong ? (
              <>
                <img
                  src={toWebpThumb(currentSong.cover, 96)}
                  alt={currentSong.title}
                  width={40}
                  height={40}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fb = getFallbackThumb(currentSong.id);
                    if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                  }}
                  className="w-10 h-10 rounded-sm object-cover shrink-0 bg-[#1C1C1C]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentSong.title}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      audioError
                        ? 'text-[#FF4D4D] font-medium'
                        : isLoadingAudio
                        ? 'text-[#1ED760]'
                        : 'text-[#B3B3B3]'
                    }`}
                  >
                    {audioError
                      ? `Error: ${audioError}`
                      : isLoadingAudio
                      ? 'Loading audio...'
                      : currentSong.artist}
                  </p>
                </div>
              </>
            ) : (
              <span className="text-xs text-[#B3B3B3]">
                Select any song to play
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 slider-group">
            {currentSong && (
              <button
                type="button"
                onClick={() => onToggleLike(currentSong)}
                aria-label={isLiked ? 'Unlike current song' : 'Like current song'}
                className="w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isLiked ? 'text-[#1ED760] fill-[#1ED760]' : 'text-[#B3B3B3]'
                  }`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLyrics}
              className={`w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                lyricsOpen ? 'text-[#1ED760]' : 'text-[#B3B3B3] hover:text-white'
              }`}
              aria-label="Toggle lyrics"
            >
              <Mic2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenQueue}
              className="relative w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label={`Queue${queueLength > 0 ? ` (${queueLength})` : ''}`}
            >
              <ListMusic className="w-4 h-4" />
              {queueLength > 0 && (
                <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#1ED760] text-black text-[8px] font-bold flex items-center justify-center">
                  {queueLength > 99 ? '99+' : queueLength}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenEqualizer}
              className="hidden sm:inline-flex w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label="Equalizer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="hidden sm:inline-flex w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              aria-label="Share"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="w-9 h-9 min-w-[36px] min-h-[36px] shrink-0 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <VolumeIcon className="w-4 h-4" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="hidden sm:block spotify-slider w-16 h-1.5 rounded-full"
              style={{
                background: `linear-gradient(to right, #1ED760 ${volumePct}%, #4d4d4d ${volumePct}%)`,
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 w-full slider-group">
          <span className="text-[10px] text-[#B3B3B3] tabular-nums w-8 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={safeMax}
            step={0.5}
            disabled={!currentSong || effectiveDuration <= 0}
            value={Math.min(currentTime, safeMax)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek track progress"
            className="spotify-slider flex-1 h-1.5 rounded-full disabled:opacity-40"
            style={{
              background: `linear-gradient(to right, #1ED760 ${progressPct}%, #4d4d4d ${progressPct}%)`,
            }}
          />
          <span className="text-[10px] text-[#B3B3B3] tabular-nums w-8">
            {formatTime(effectiveDuration)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className={`w-10 h-10 flex items-center justify-center rounded-full btn-lift btn-press btn-focus ${isShuffle ? 'text-[#1ED760]' : 'text-[#B3B3B3]'}`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!currentSong}
            data-disabled-reason={!currentSong ? 'Select a track to enable playback' : undefined}
            title={!currentSong ? 'Select a track to enable playback' : 'Previous song'}
            aria-label="Previous song"
            className="w-10 h-10 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white disabled:opacity-40 btn-lift btn-press btn-focus"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!currentSong}
            data-loading={isLoadingAudio || undefined}
            data-disabled-reason={!currentSong ? 'Select a track to play' : undefined}
            title={!currentSong ? 'Select a track to play' : isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed btn-lift btn-press btn-focus"
          >
            {isLoadingAudio ? (
              <Loader2 className="w-4 h-4 animate-spin text-black" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-black" />
            ) : (
              <Play className="w-4 h-4 fill-black ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!currentSong}
            data-disabled-reason={!currentSong ? 'Select a track to enable playback' : undefined}
            title={!currentSong ? 'Select a track to enable playback' : 'Next song'}
            aria-label="Next song"
            className="w-10 h-10 flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white disabled:opacity-40 btn-lift btn-press btn-focus"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Cycle repeat mode"
            className={`w-10 h-10 flex items-center justify-center rounded-full btn-lift btn-press btn-focus ${repeatMode !== 'off' ? 'text-[#1ED760]' : 'text-[#B3B3B3]'}`}
          >
            <RepeatIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}




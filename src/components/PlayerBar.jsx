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
} from 'lucide-react';
import { formatTime } from '../data/musicData';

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
  isLiked,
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
}) {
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
      className="fixed bottom-0 left-0 right-0 z-40 bg-black/95 backdrop-blur-lg border-t border-white/10 px-3 sm:px-5 py-2.5 md:h-[88px] md:py-0 flex flex-col justify-center"
    >
      {/* Desktop 3-column layout */}
      <div className="hidden md:grid md:grid-cols-[1fr_1.4fr_1fr] items-center gap-4 w-full max-w-[1800px] mx-auto">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          {currentSong ? (
            <>
              <img
                src={currentSong.cover}
                alt={currentSong.title}
                onError={(e) => {
                  const fb = `https://i.ytimg.com/vi/${currentSong.id}/hqdefault.jpg`;
                  if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                }}
                className="w-14 h-14 rounded-md object-cover shadow-lg shrink-0 bg-[#181818]"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {currentSong.title}
                </p>
                {currentSong.artistId ? (
                  <button
                    type="button"
                    onClick={() => onSelectArtist(currentSong.artistId)}
                    className="text-xs text-[#B3B3B3] hover:text-white hover:underline truncate block max-w-full text-left cursor-pointer"
                  >
                    {currentSong.artist}
                  </button>
                ) : (
                  <p className="text-xs text-[#B3B3B3] truncate">
                    {currentSong.artist}
                  </p>
                )}
                {audioError ? (
                  <p className="text-[11px] text-red-400 font-medium truncate mt-0.5">
                    Error: {audioError}
                  </p>
                ) : isLoadingAudio ? (
                  <p className="text-[11px] text-[#1DB954] truncate mt-0.5">
                    Extracting real audio stream...
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onToggleLike(currentSong)}
                aria-label={isLiked ? 'Unlike current song' : 'Like current song'}
                className="p-2 rounded-full hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isLiked
                      ? 'text-[#1DB954] fill-[#1DB954]'
                      : 'text-[#B3B3B3] hover:text-white'
                  }`}
                />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 text-xs text-[#B3B3B3]">
              <div className="w-14 h-14 rounded-md bg-[#181818] border border-white/5 shrink-0" />
              <span>Select any song to play audio</span>
            </div>
          )}
        </div>

        {/* Center: Playback Controls & Progress Bar */}
        <div className="flex flex-col items-center gap-1.5 w-full max-w-xl mx-auto">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              title={isShuffle ? 'Shuffle: On' : 'Shuffle: Off'}
              className={`relative p-1.5 transition-colors cursor-pointer ${
                isShuffle ? 'text-[#1DB954]' : 'text-[#B3B3B3] hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              {isShuffle && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954]" />
              )}
            </button>

            <button
              type="button"
              onClick={onPrev}
              disabled={!currentSong}
              aria-label="Previous song"
              className="p-1.5 text-[#B3B3B3] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!currentSong}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-white hover:scale-105 disabled:opacity-40 text-black flex items-center justify-center transition-transform shadow-md cursor-pointer"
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
              aria-label="Next song"
              className="p-1.5 text-[#B3B3B3] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Cycle repeat mode"
              title={`Repeat: ${repeatMode}`}
              className={`relative p-1.5 transition-colors cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[#1DB954]'
                  : 'text-[#B3B3B3] hover:text-white'
              }`}
            >
              <RepeatIcon className="w-4 h-4" />
              {repeatMode !== 'off' && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954]" />
              )}
            </button>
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
                background: `linear-gradient(to right, #1DB954 ${progressPct}%, #4d4d4d ${progressPct}%)`,
              }}
            />
            <span className="text-[11px] text-[#B3B3B3] tabular-nums w-9">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right: Audio-only badge + Volume Slider */}
        <div className="flex items-center justify-end gap-2.5 slider-group">
          <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1DB954]/10 text-[#1DB954] border border-[#1DB954]/20 mr-1">
            Audio Only
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="p-1.5 text-[#B3B3B3] hover:text-white transition-colors cursor-pointer"
          >
            <VolumeIcon className="w-5 h-5" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={effectiveVolume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="spotify-slider w-24 lg:w-28 h-1.5 rounded-full"
            style={{
              background: `linear-gradient(to right, #1DB954 ${volumePct}%, #4d4d4d ${volumePct}%)`,
            }}
          />
          <span className="text-[11px] text-[#B3B3B3] tabular-nums w-8 text-right">
            {volumePct}%
          </span>
        </div>
      </div>

      {/* Mobile Compact Player Bar */}
      <div className="flex md:hidden flex-col gap-2 w-full">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {currentSong ? (
              <>
                <img
                  src={currentSong.cover}
                  alt={currentSong.title}
                  onError={(e) => {
                    const fb = `https://i.ytimg.com/vi/${currentSong.id}/hqdefault.jpg`;
                    if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                  }}
                  className="w-10 h-10 rounded object-cover shrink-0 bg-[#181818]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentSong.title}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      audioError
                        ? 'text-red-400 font-medium'
                        : isLoadingAudio
                        ? 'text-[#1DB954]'
                        : 'text-[#B3B3B3]'
                    }`}
                  >
                    {audioError
                      ? `Error: ${audioError}`
                      : isLoadingAudio
                      ? 'Loading real audio...'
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

          <div className="flex items-center gap-1.5 shrink-0 slider-group">
            {currentSong && (
              <button
                type="button"
                onClick={() => onToggleLike(currentSong)}
                aria-label={isLiked ? 'Unlike current song' : 'Like current song'}
                className="p-1.5"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isLiked ? 'text-[#1DB954] fill-[#1DB954]' : 'text-[#B3B3B3]'
                  }`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="p-1 text-[#B3B3B3]"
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
              className="spotify-slider w-16 h-1.5 rounded-full"
              style={{
                background: `linear-gradient(to right, #1DB954 ${volumePct}%, #4d4d4d ${volumePct}%)`,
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
              background: `linear-gradient(to right, #1DB954 ${progressPct}%, #4d4d4d ${progressPct}%)`,
            }}
          />
          <span className="text-[10px] text-[#B3B3B3] tabular-nums w-8">
            {formatTime(effectiveDuration)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className={`p-1 ${isShuffle ? 'text-[#1DB954]' : 'text-[#B3B3B3]'}`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!currentSong}
            aria-label="Previous song"
            className="p-1 text-[#B3B3B3] hover:text-white disabled:opacity-40"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!currentSong}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center shadow disabled:opacity-40"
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
            aria-label="Next song"
            className="p-1 text-[#B3B3B3] hover:text-white disabled:opacity-40"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Cycle repeat mode"
            className={`p-1 ${repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-[#B3B3B3]'}`}
          >
            <RepeatIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}

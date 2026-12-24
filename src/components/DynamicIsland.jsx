import React from 'react';
import { Play, Pause, X } from 'lucide-react';

export default function DynamicIsland({
  currentSong,
  isPlaying,
  onTogglePlay,
  onExpand,
  onClose,
}) {
  const handleExpand = (event) => {
    event.stopPropagation();
    onExpand();
  };

  const handleToggle = (event) => {
    event.stopPropagation();
    onTogglePlay();
  };

  const handleClose = (event) => {
    event.stopPropagation();
    onClose();
  };

  if (!currentSong) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Expand now playing: ${currentSong.title} by ${currentSong.artist}`}
      onClick={handleExpand}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleExpand(e);
        }
        if (e.key === 'Escape') {
          handleClose(e);
        }
      }}
      className="fixed top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 rounded-full privacy-glass animate-island-enter cursor-pointer select-none max-w-[calc(100vw-1.5rem)] overflow-hidden btn-lift btn-press btn-focus"
    >
      <div className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0">
        <img
          src={currentSong.cover}
          alt=""
          aria-hidden="true"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex flex-col items-start min-w-[120px] max-w-[160px]">
        <span className="text-xs font-bold text-white truncate">{currentSong.title}</span>
        <span className="text-[10px] text-[#B3B3B3] truncate">{currentSong.artist}</span>
      </div>

      {isPlaying && (
        <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
          <div className="w-1 h-full bg-[#1ED760] rounded-full animate-eq-1 origin-bottom" />
          <div className="w-1 h-full bg-[#1ED760] rounded-full animate-eq-2 origin-bottom" />
          <div className="w-1 h-full bg-[#1ED760] rounded-full animate-eq-3 origin-bottom" />
        </div>
      )}

      <button
        type="button"
        onClick={handleToggle}
        className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center shrink-0 cursor-pointer btn-lift btn-press btn-focus"
        aria-label={isPlaying ? 'Pause' : 'Play'}
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <button
        type="button"
        onClick={handleClose}
        className="w-6 h-6 rounded-full flex items-center justify-center text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        aria-label="Hide dynamic island"
        title="Hide dynamic island"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

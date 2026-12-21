import React, { useState, useRef, useEffect } from 'react';
import { X, ListMusic, Heart, Trash2, GripVertical, Play, Pause } from 'lucide-react';
import { formatTime } from '../data/musicData';

export default function QueuePanel({
  isOpen,
  queue,
  currentIndex,
  isPlaying,
  currentSong,
  onClose,
  onReorder,
  onRemove,
  onPlayFromIndex,
  onAddToUpNext,
  sleepTimer,
  sleepTimerRemaining = 0,
  onStartSleepTimer,
  onCancelSleepTimer,
}) {
  const [draggedIndex, setDraggedIndex] = useState(null);

  const handleDragStart = (e, index) => {
    if (index === currentIndex) return;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (sourceIndex !== targetIndex && sourceIndex !== currentIndex && targetIndex !== currentIndex) {
      onReorder(sourceIndex, targetIndex);
    }
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const formatSleepTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };



  if (!isOpen) return null;

  const upcomingTracks = queue.slice(currentIndex + 1);
  const historyTracks = queue.slice(0, currentIndex);

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full md:w-[380px] md:bottom-[90px] flex flex-col bg-[#121212] border-l border-[#7C7C7C]/30 animate-fade-in">
      {/* Handle bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h2 className="text-lg font-bold text-white">Queue</h2>
        <div className="flex items-center gap-2">
          {sleepTimer && (
            <span className="text-xs font-mono text-[#1ED760] bg-[#1ED760]/10 px-2 py-1 rounded-full">
              Sleep: {formatSleepTime(sleepTimerRemaining)}
            </span>
          )}
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
            aria-label="Close queue"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Sleep Timer Controls */}
      {!sleepTimer && (
        <div className="px-4 py-3 border-b border-white/10 bg-[#121212]/50">
          <p className="text-xs font-semibold text-[#B3B3B3] mb-2">Sleep Timer</p>
          <div className="flex flex-wrap gap-2">
            {[15, 30, 45, 60, 90, 120].map((min) => (
              <button
                key={min}
                onClick={() => onStartSleepTimer?.(min)}
                className="px-3 py-1.5 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-white border border-white/10 transition-colors btn-lift btn-press btn-focus"
              >
                {min} min
              </button>
            ))}
            <button
              onClick={() => onStartSleepTimer?.('custom')}
              className="px-3 py-1.5 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-[#1ED760] border border-[#1ED760]/50 transition-colors btn-lift btn-press btn-focus"
            >
              Custom
            </button>
          </div>
        </div>
      )}

      {sleepTimer && (
        <div className="px-4 py-3 border-b border-white/10 bg-[#121212]/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1ED760]">Sleep timer active</span>
            <button
              onClick={() => onCancelSleepTimer?.()}
              className="text-xs text-[#B3B3B3] hover:text-white btn-lift btn-press btn-focus"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Now Playing */}
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-[#1ED760]/10 to-transparent">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1ED760] mb-2">Now Playing</p>
        {currentSong && (
          <button
            onClick={() => onPlayFromIndex(currentIndex)}
            className="flex items-center gap-3 w-full text-left btn-lift btn-press btn-focus"
          >
            <img
              src={currentSong.cover}
              alt={currentSong.title}
              className="w-12 h-12 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{currentSong.title}</p>
              <p className="text-xs text-[#B3B3B3] truncate">{currentSong.artist}</p>
            </div>
            {isPlaying ? (
              <Pause className="w-5 h-5 text-[#1ED760]" />
            ) : (
              <Play className="w-5 h-5 text-[#B3B3B3]" />
            )}
          </button>
        )}
      </div>

      {/* Up Next */}
      {(upcomingTracks.length > 0 || historyTracks.length > 0) && (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
          {upcomingTracks.length > 0 && (
            <>
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B3B3B3]">
                  Up Next ({upcomingTracks.length})
                </p>
                {upcomingTracks.length > 1 && (
                  <button
                    onClick={() => onReorder('clear', 'clear')}
                    className="text-xs text-[#B3B3B3] hover:text-white btn-lift btn-press btn-focus"
                  >
                    Clear
                  </button>
                )}
              </div>
              {upcomingTracks.map((song, idx) => (
                <QueueTrackRow
                  key={song.id}
                  song={song}
                  index={currentIndex + 1 + idx}
                  isCurrent={false}
                  isDragging={draggedIndex === currentIndex + 1 + idx}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                  onPlay={() => onPlayFromIndex(currentIndex + 1 + idx)}
                  onRemove={() => onRemove(song.id)}
                  onAddToUpNext={() => onAddToUpNext(song)}
                />
              ))}
            </>
          )}

          {historyTracks.length > 0 && (
            <div className="pt-4 border-t border-white/10">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B3B3B3] px-2 mb-2">
                History ({historyTracks.length})
              </p>
              {historyTracks.slice(-10).reverse().map((song, idx) => (
                <QueueTrackRow
                  key={song.id}
                  song={song}
                  index={currentIndex - 1 - idx}
                  isCurrent={false}
                  isHistory
                  onPlay={() => onPlayFromIndex(currentIndex - 1 - idx)}
                  onAddToUpNext={() => onAddToUpNext(song)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {queue.length <= 1 && (
        <div className="flex-1 flex items-center justify-center px-4 text-[#B3B3B3]">
          <p className="text-center">Queue is empty. Add songs to play next.</p>
        </div>
      )}
    </div>
  );
}

function QueueTrackRow({
  song,
  index,
  isCurrent,
  isDragging,
  isHistory,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onPlay,
  onRemove,
  onAddToUpNext,
}) {
  return (
    <div
      draggable={!isHistory}
      onDragStart={(e) => onDragStart?.(e, index)}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop?.(e, index)}
      onDragEnd={onDragEnd}
      className={`group flex items-center gap-3 px-2 py-2 rounded-xl transition-colors cursor-pointer ${
        isDragging ? 'opacity-50 bg-white/5' : 'hover:bg-white/5'
      }`}
    >
      {!isHistory && (
        <span
          className="p-1 text-[#B3B3B3] hover:text-white shrink-0 cursor-grab"
          aria-label="Drag to reorder"
        >
          <GripVertical className="w-5 h-5" />
        </span>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); onPlay(); }}
        className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 flex-shrink-0 btn-lift btn-press btn-focus"
      >
        <img
          src={song.cover}
          alt={song.title}
          className="w-full h-full object-cover"
        />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white truncate">{song.title}</p>
        <p className="text-xs text-[#B3B3B3] truncate">{song.artist}</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {!isHistory && (
          <button
            onClick={(e) => { e.stopPropagation(); onAddToUpNext(); }}
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#1ED760] hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
            aria-label="Add to up next"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        )}
        {!isHistory && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-red-400 hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
            aria-label="Remove from queue"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
        {isHistory && (
          <button
            onClick={(e) => { e.stopPropagation(); onAddToUpNext(); }}
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#1ED760] hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
            aria-label="Play again"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}




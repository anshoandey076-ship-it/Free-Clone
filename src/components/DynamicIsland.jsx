import { useEffect, useRef, useState } from 'react';
import { Play, Pause, X } from 'lucide-react';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';

const ISLAND_POS_KEY = 'vibestream:island-pos';
const MARGIN = 8;

function readStoredPosition() {
  try {
    const raw = window.localStorage.getItem(ISLAND_POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (
      p &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.y) &&
      p.x >= 0 &&
      p.y >= 0
    ) {
      return { x: p.x, y: p.y };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return null;
}

export default function DynamicIsland({
  currentSong,
  isPlaying,
  onTogglePlay,
  onExpand,
  onClose,
  morphHidden = false,
  skipEnterAnimation = false,
}) {
  // Persisted (dragged) position in viewport coordinates; null = default top-center
  const [pos, setPos] = useState(readStoredPosition);
  const [dragging, setDragging] = useState(false);
  const islandRef = useRef(null);
  const startRef = useRef(null);
  const didDragRef = useRef(false);

  // Re-clamp the stored position to the viewport whenever it changes size.
  useEffect(() => {
    const clamp = () => {
      const el = islandRef.current;
      setPos((p) => {
        if (!p || !el) return p;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        return {
          x: Math.min(Math.max(MARGIN, p.x), window.innerWidth - w - MARGIN),
          y: Math.min(Math.max(MARGIN, p.y), window.innerHeight - h - MARGIN),
        };
      });
    };
    clamp();
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, []);

  const handleExpand = (event) => {
    if (didDragRef.current) return;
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

  /* ---------------- Drag & drop ---------------- */
  const onPointerDown = (e) => {
    // Let the inner buttons / controls own their own pointer interactions.
    if (e.target.closest('button, a, input, [data-no-drag]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const el = islandRef.current;
    if (!el) return;
    startRef.current = {
      px: e.clientX,
      py: e.clientY,
      x: pos ? pos.x : el.getBoundingClientRect().left,
      y: pos ? pos.y : el.getBoundingClientRect().top,
      id: e.pointerId,
      w: el.offsetWidth,
      h: el.offsetHeight,
    };
    didDragRef.current = false;
    setDragging(true);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture unsupported — drag still works via window handlers */
    }
  };

  const onPointerMove = (e) => {
    const s = startRef.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.px;
    const dy = e.clientY - s.py;
    if (!didDragRef.current && Math.hypot(dx, dy) > 3) {
      didDragRef.current = true;
    }
    if (!didDragRef.current) return;
    const nx = Math.min(
      Math.max(MARGIN, s.x + dx),
      window.innerWidth - s.w - MARGIN
    );
    const ny = Math.min(
      Math.max(MARGIN, s.y + dy),
      window.innerHeight - s.h - MARGIN
    );
    setPos({ x: nx, y: ny });
  };

  const onPointerUp = (e) => {
    const s = startRef.current;
    if (!s || s.id !== e.pointerId) return;
    startRef.current = null;
    setDragging(false);
    if (didDragRef.current) {
      setPos((p) => {
        if (p) {
          try {
            window.localStorage.setItem(ISLAND_POS_KEY, JSON.stringify(p));
          } catch {
            /* storage full / private mode */
          }
        }
        return p;
      });
    }
    try {
      islandRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
  };

  /* ----------------------------------------------- */

  if (!currentSong) return null;

  const style = {
    ...(pos != null
      ? { left: pos.x, top: pos.y, transform: 'none', animation: 'none' }
      : {}),
    ...(skipEnterAnimation ? { animation: 'none' } : {}),
    opacity: morphHidden ? 0 : 1,
    transition: 'opacity 180ms cubic-bezier(0.16, 1, 0.3, 1)',
    ...(morphHidden ? { pointerEvents: 'none' } : {}),
  };

  return (
    <div
      ref={islandRef}
      data-dynamic-island="true"
      role="button"
      tabIndex={0}
      aria-label={`Now playing: ${currentSong.title} by ${currentSong.artist}. Drag to move, press Enter to expand.`}
      title={dragging ? 'Release to drop' : 'Drag to move · Click to expand'}
      onClick={handleExpand}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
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
      className={`fixed top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 rounded-full privacy-glass animate-island-enter select-none max-w-[calc(100vw-1.5rem)] overflow-hidden btn-lift btn-press btn-focus ${
        dragging
          ? 'cursor-grabbing shadow-[0_14px_36px_rgba(0,0,0,0.55)] ring-2 ring-[#1ED760]/30'
          : 'cursor-grab'
      }`}
      style={style}
    >
      <div
        data-island-artwork="true"
        className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0"
      >
        <img
          src={toWebpThumb(currentSong.cover, 96)}
          alt=""
          aria-hidden="true"
          width={32}
          height={32}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const fb = getFallbackThumb(currentSong.id);
            if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
          }}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex flex-col items-start min-w-[120px] max-w-[160px]">
        <span className="text-xs font-bold text-white truncate">
          {currentSong.title}
        </span>
        <span className="text-[10px] text-[#B3B3B3] truncate">
          {currentSong.artist}
        </span>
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
        {isPlaying ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4 ml-0.5" />
        )}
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

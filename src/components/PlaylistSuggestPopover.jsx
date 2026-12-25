import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Check } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Shared hover-open/close timing                                      */
/* ------------------------------------------------------------------ */

export function useHoverPopover(openDelay = 150, closeDelay = 220) {
  const [open, setOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  useEffect(
    () => () => {
      if (openTimer.current) clearTimeout(openTimer.current);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    []
  );

  const cancelTimers = () => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  };

  /** Trigger element handlers: hover + keyboard focus + touch click. */
  const trigger = {
    onMouseEnter: (e) => {
      cancelTimers();
      setAnchorEl(e.currentTarget);
      openTimer.current = setTimeout(() => setOpen(true), openDelay);
    },
    onMouseLeave: () => {
      cancelTimers();
      closeTimer.current = setTimeout(() => setOpen(false), closeDelay);
    },
    onFocus: (e) => {
      cancelTimers();
      setAnchorEl(e.currentTarget);
      openTimer.current = setTimeout(() => setOpen(true), openDelay);
    },
    onBlur: () => {
      cancelTimers();
      closeTimer.current = setTimeout(() => setOpen(false), closeDelay);
    },
    /** Touch / keyboard fallback — toggles immediately. */
    onClick: (e) => {
      e.stopPropagation();
      cancelTimers();
      setAnchorEl(e.currentTarget);
      setOpen((v) => !v);
    },
  };

  /** Panel element handlers: keep open while the pointer is on it. */
  const panel = {
    onMouseEnter: () => {
      cancelTimers();
      setOpen(true);
    },
    onMouseLeave: () => {
      cancelTimers();
      closeTimer.current = setTimeout(() => setOpen(false), closeDelay);
    },
  };

  return { open, setOpen, anchorEl, trigger, panel, close: () => { cancelTimers(); setOpen(false); } };
}

/* ------------------------------------------------------------------ */
/*  Personalized ranking: keyword match, recency, activity            */
/* ------------------------------------------------------------------ */

function rankPlaylists(playlists, song) {
  const q = [song.title, song.artist, song.album, song.genre]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const words = new Set(
    q
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );

  const score = (pl) => {
    let s = 0;
    const name = pl.name.toLowerCase();
    words.forEach((w) => {
      if (name.includes(w)) s += 4;
    });
    if (pl.lastAddedAt) s += 2; // recently used
    if (pl.songIds?.length) s += 1; // an active playlist
    if (pl.songIds?.includes(song.id)) s -= 2; // already here → deprioritize
    return s;
  };

  return [...playlists].sort((a, b) => {
    const d = score(b) - score(a);
    if (d) return d;
    return (b.lastAddedAt || 0) - (a.lastAddedAt || 0);
  });
}

/* ------------------------------------------------------------------ */
/*  The hover overlay panel itself (portaled, fixed-positioned)       */
/* ------------------------------------------------------------------ */

export function PlaylistSuggestPanel({
  anchorEl,
  song,
  playlists,
  onAdd,
  onOpenCreate,
  onClose,
  panelHandlers,
}) {
  const ref = useRef(null);
  const [justAdded, setJustAdded] = useState(null);
  const [pos, setPos] = useState(null);
  const [entered, setEntered] = useState(false);
  const ordered = rankPlaylists(playlists, song).slice(0, 6);
  const alreadyCount = playlists.filter((pl) => pl.songIds?.includes(song.id)).length;

  const resolveAnchor = () => {
    if (!anchorEl) return null;
    // DOM node
    if (typeof anchorEl === 'object' && !( 'current' in anchorEl )) return anchorEl;
    // React ref
    if (typeof anchorEl === 'object' && 'current' in anchorEl) return anchorEl.current;
    // function provider
    if (typeof anchorEl === 'function') return anchorEl();
    return null;
  };

  // Pin to the trigger element, flipping to stay inside the viewport.
  useEffect(() => {
    const apply = () => {
      const anchor = resolveAnchor();
      const el = ref.current;
      if (!anchor || !el) return;
      const a = anchor.getBoundingClientRect();
      const w = el.offsetWidth || 224;
      const h = el.offsetHeight || 200;
      const gap = 6;

      let left = Math.min(a.left, Math.max(gap, window.innerWidth - w - gap));
      let top = a.bottom + gap;
      let origin = 'top';
      if (top + h > window.innerHeight - gap) {
        top = Math.max(gap, a.top - gap - h);
        origin = 'bottom';
      }
      setPos({ left, top, origin });
    };

    apply();
    const raf = requestAnimationFrame(apply);
    window.addEventListener('scroll', apply, true);
    window.addEventListener('resize', apply);

    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);

    const onOutside = (e) => {
      const el = ref.current;
      const anchor = resolveAnchor();
      if (
        el && !el.contains(e.target) &&
        anchor && !anchor.contains(e.target)
      ) {
        onClose?.();
      }
    };
    document.addEventListener('mousedown', onOutside);

    requestAnimationFrame(() => setEntered(true));

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', apply, true);
      window.removeEventListener('resize', apply);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [anchorEl, onClose]);

  const handleAdd = (pl) => {
    onAdd?.(pl.id, song);
    setJustAdded(pl.id);
    setTimeout(() => {
      setJustAdded(null);
      onClose?.();
    }, 450);
  };

  const handleCreate = () => {
    onClose?.();
    onOpenCreate?.();
  };

  return createPortal(
    <div
      ref={ref}
      {...panelHandlers}
      role="dialog"
      aria-label={`Add ${song.title} to playlist`}
      className={`fixed z-[9999] w-56 bg-[#242424] border border-[#7C7C7C]/40 rounded-md p-1.5 shadow-[0_14px_36px_rgba(0,0,0,0.5)] ${
        pos && entered ? 'opacity-100 menu-pop-in' : 'opacity-0'
      }`}
      style={{
        left: pos?.left ?? -9999,
        top: pos?.top ?? -9999,
        transformOrigin: pos?.origin === 'bottom' ? 'top' : 'bottom',
        visibility: pos ? 'visible' : 'hidden',
      }}
    >
      <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#B3B3B3]">
        Add to playlist
      </p>
      <p className="px-2.5 pb-1.5 text-xs text-white truncate">{song.title}</p>

      <div className="max-h-52 overflow-y-auto">
        {ordered.length === 0 ? (
          <p className="px-2.5 py-2 text-xs text-[#A7A7A7]">
            No playlists yet
          </p>
        ) : (
          ordered.map((pl) => {
            const isAdded =
              justAdded === pl.id || pl.songIds?.includes(song.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdd(pl);
                }}
                className="w-full flex items-center gap-2.5 text-left px-2.5 py-2 rounded-lg text-xs text-white hover:bg-white/10 cursor-pointer"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: pl.accent || '#1ED760' }}
                  aria-hidden="true"
                />
                <span className="truncate flex-1">{pl.name}</span>
                <span className="text-[10px] text-[#B3B3B3] tabular-nums shrink-0">
                  {pl.songIds?.length ?? 0}
                </span>
                {isAdded && (
                  <Check className="w-3.5 h-3.5 text-[#1ED760] shrink-0" />
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="my-1 h-px bg-white/10" />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleCreate();
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold text-[#1ED760] hover:bg-white/10 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        New playlist
      </button>

      {alreadyCount > 0 && ordered.length > 0 && (
        <p className="px-2.5 pt-1.5 pb-0.5 text-[10px] text-[#A7A7A7]">
          {alreadyCount} of {playlists.length} playlists already include this song
        </p>
      )}
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/*  Convenience: a "+" trigger button that previews playlists on hover */
/* ------------------------------------------------------------------ */

export function PlusPlaylistButton({
  song,
  playlists,
  onAdd,
  onOpenCreate,
  className = '',
  title = 'Add to playlist',
}) {
  const { open, anchorEl, trigger, panel, close } = useHoverPopover();

  return (
    <>
      <button
        type="button"
        {...trigger}
        title={title}
        aria-label={title}
        aria-expanded={open}
        className={`p-1.5 rounded-full text-[#B3B3B3] hover:text-[#1ED760] hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus ${className}`}
      >
        <Plus className="w-4 h-4" />
      </button>
      {open && anchorEl && (
        <PlaylistSuggestPanel
          anchorEl={anchorEl}
          song={song}
          playlists={playlists}
          onAdd={onAdd}
          onOpenCreate={onOpenCreate}
          onClose={close}
          panelHandlers={panel}
        />
      )}
    </>
  );
}

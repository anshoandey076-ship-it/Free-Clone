import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  MoreHorizontal,
  ListMusic,
  ListEnd,
  ListPlus,
  UserRound,
  Heart,
  Check,
  ChevronRight,
} from 'lucide-react';

export default function SongContextMenu({
  song,
  isLiked,
  playlists = [],
  onAddToQueue,
  onPlayNext,
  onAddToPlaylist,
  onSelectArtist,
  onToggleLike,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const [addedId, setAddedId] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0, flip: false, alignRight: false });
  const [positioned, setPositioned] = useState(false);

  // Measure the trigger button + rendered menu, then pin the portaled menu to
  // the button with position: fixed. Flips up / aligns right when there is no
  // viewport room below / to the right of the button.
  useEffect(() => {
    if (!open) return;
    if (!buttonRef.current) return;

    const applyPosition = () => {
      const menu = menuRef.current;
      if (!menu) return;
      const bRect = buttonRef.current.getBoundingClientRect();
      const mRect = menu.getBoundingClientRect();
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const gap = 8;

      let top = bRect.bottom + gap;
      let flip = false;
      if (top + mRect.height > viewportH) {
        top = bRect.top - gap - mRect.height;
        flip = true;
        if (top < gap) top = gap;
      }

      let left = bRect.left;
      let alignRight = false;
      if (left + mRect.width > viewportW - gap) {
        left = bRect.right - mRect.width;
        alignRight = true;
        if (left < gap) left = gap;
      }

      setPosition({ top, left, flip, alignRight });
      setPositioned(true);
    };

    const raf = requestAnimationFrame(applyPosition);

    const onOutside = (e) => {
      if (
        buttonRef.current &&
        !buttonRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
        setShowPlaylists(false);
        setPositioned(false);
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setShowPlaylists(false);
        setPositioned(false);
      }
    };

    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', applyPosition, true);
    window.addEventListener('resize', applyPosition, true);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', applyPosition, true);
      window.removeEventListener('resize', applyPosition, true);
    };
  }, [open]);

  const handleAction = (e, fn) => {
    e.stopPropagation();
    fn?.();
    setOpen(false);
    setShowPlaylists(false);
  };

  return (
    <>
      <div className={`inline-block ${className}`} ref={buttonRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
            setShowPlaylists(false);
          }}
          aria-label={`More options for ${song.title}`}
          title="More options"
          className="p-1.5 rounded-full text-[#A7A7A7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            className={`fixed z-[9999] min-w-[190px] w-max whitespace-nowrap ${
              positioned ? 'opacity-100 menu-pop-in' : 'opacity-0'
            } bg-[#242424] border border-[#7C7C7C]/40 rounded-md p-1.5 text-xs`}
            style={{
              top: position.top,
              left: position.left,
              transformOrigin: `${position.flip ? 'bottom' : 'top'} ${
                position.alignRight ? 'right' : 'left'
              }`,
            }}
          >
            {showPlaylists ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowPlaylists(false);
                  }}
                  className="w-full flex items-center gap-3 whitespace-nowrap text-left px-2.5 py-1.5 text-xs font-bold text-[#1ED760] hover:bg-[#1C1C1C] rounded-md cursor-pointer btn-lift btn-press btn-focus"
                >
                  ← Back to menu
                </button>
                <div className="my-1 h-px bg-white/10" />
                {playlists.length === 0 ? (
                  <p className="px-2.5 py-2 text-[#A7A7A7]">No playlists yet</p>
                ) : (
                  playlists.map((pl) => {
                    const alreadyIn = pl.songIds?.includes(song.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToPlaylist?.(pl.id, song);
                          setAddedId(pl.id);
                          setTimeout(() => {
                            setAddedId(null);
                            setOpen(false);
                            setShowPlaylists(false);
                          }, 500);
                        }}
                        className="w-full flex items-center gap-3 justify-between whitespace-nowrap px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer btn-lift btn-press btn-focus"
                      >
                        <span className="truncate">{pl.name}</span>
                        {(alreadyIn || addedId === pl.id) && (
                          <Check className="w-3.5 h-3.5 text-[#1ED760] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </>
            ) : (
              <>
                {onAddToQueue && (
                  <button
                    type="button"
                    onClick={(e) => handleAction(e, () => onAddToQueue(song))}
                    className="w-full flex items-center gap-3 whitespace-nowrap text-left px-2.5 py-2 rounded-lg text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <ListMusic className="w-4 h-4 text-[#A7A7A7]" />
                    <span>Add to Queue</span>
                  </button>
                )}

                {onPlayNext && (
                  <button
                    type="button"
                    onClick={(e) => handleAction(e, () => onPlayNext(song))}
                    className="w-full flex items-center gap-3 whitespace-nowrap text-left px-2.5 py-2 rounded-lg text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <ListEnd className="w-4 h-4 text-[#A7A7A7]" />
                    <span>Play Next</span>
                  </button>
                )}

                {onAddToPlaylist && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowPlaylists(true);
                    }}
                    className="w-full flex items-center gap-3 justify-between whitespace-nowrap text-left px-2.5 py-2 rounded-lg text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <span className="flex items-center gap-2.5">
                      <ListPlus className="w-4 h-4 text-[#A7A7A7]" />
                      <span>Add to Playlist</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#A7A7A7]" />
                  </button>
                )}

                {song.artistId && onSelectArtist && (
                  <button
                    type="button"
                    onClick={(e) =>
                      handleAction(e, () => onSelectArtist(song.artistId))
                    }
                    className="w-full flex items-center gap-3 whitespace-nowrap text-left px-2.5 py-2 rounded-lg text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <UserRound className="w-4 h-4 text-[#A7A7A7]" />
                    <span>Go to Artist</span>
                  </button>
                )}

                <div className="my-1 h-px bg-white/10" />

                {onToggleLike && (
                  <button
                    type="button"
                    onClick={(e) => handleAction(e, () => onToggleLike(song))}
                    className="w-full flex items-center gap-3 whitespace-nowrap text-left px-2.5 py-2 rounded-lg text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isLiked ? 'text-[#1ED760] fill-[#1ED760]' : 'text-[#A7A7A7]'
                      }`}
                    />
                    <span>
                      {isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

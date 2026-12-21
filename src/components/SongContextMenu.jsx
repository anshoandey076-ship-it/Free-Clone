import React, { useState, useRef, useEffect } from 'react';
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
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setShowPlaylists(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const handleAction = (e, fn) => {
    e.stopPropagation();
    fn?.();
    setOpen(false);
    setShowPlaylists(false);
  };

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
          setShowPlaylists(false);
        }}
        aria-label={`More options for ${song.title}`}
        title="More options"
        className="p-1.5 rounded-full text-[#A7A7A7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 bottom-8 z-40 w-52 bg-[#242424] border border-[#7C7C7C]/40 rounded-md p-1.5 text-xs animate-fade-in"
        >
          {showPlaylists ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPlaylists(false);
                }}
                className="w-full px-2.5 py-1.5 text-left text-xs font-bold text-[#1ED760] hover:bg-[#1C1C1C] rounded-md cursor-pointer"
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
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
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
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
                >
                  <ListMusic className="w-4 h-4 text-[#A7A7A7]" />
                  <span>Add to Queue</span>
                </button>
              )}

              {onPlayNext && (
                <button
                  type="button"
                  onClick={(e) => handleAction(e, () => onPlayNext(song))}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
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
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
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
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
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
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-white hover:bg-white/10 text-left cursor-pointer"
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
        </div>
      )}
    </div>
  );
}





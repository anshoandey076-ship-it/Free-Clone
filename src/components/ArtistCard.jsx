import React, { useState } from 'react';
import { Play, BadgeCheck } from 'lucide-react';

export default function ArtistCard({ artist, onSelectArtist, onPlayArtist }) {
  const [imgError, setImgError] = useState(false);
  const initials = (artist.name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div
      onClick={() => onSelectArtist(artist.id)}
      className="group bg-[#181818] hover:bg-[#242424] rounded-xl p-3.5 sm:p-4 transition-all duration-200 cursor-pointer border border-white/5 hover:border-white/10"
    >
      <div className="relative aspect-square w-full mb-3.5">
        {artist.avatar && !imgError ? (
          <img
            src={artist.avatar}
            alt={artist.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover rounded-full shadow-xl ring-2 ring-white/5 group-hover:ring-[#1DB954]/40 transition-all bg-[#282828]"
          />
        ) : (
          <div className="w-full h-full rounded-full shadow-xl ring-2 ring-white/5 bg-gradient-to-br from-[#1DB954]/30 to-[#282828] flex items-center justify-center text-2xl sm:text-3xl font-extrabold text-white">
            {initials}
          </div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlayArtist(artist.id);
          }}
          aria-label={`Play ${artist.name}`}
          className="absolute bottom-1 right-1 w-11 h-11 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black flex items-center justify-center shadow-xl shadow-black/60 opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-200 hover:scale-105 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-black ml-0.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 min-w-0">
        <h3 className="font-semibold text-sm text-white truncate">{artist.name}</h3>
        {artist.verified && (
          <BadgeCheck className="w-4 h-4 text-[#1DB954] shrink-0" />
        )}
      </div>
      <p className="text-xs text-[#B3B3B3] truncate mt-0.5">{artist.genre}</p>
    </div>
  );
}

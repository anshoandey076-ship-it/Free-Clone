import React, { useState } from 'react';
import { Play, BadgeCheck } from 'lucide-react';
import { SpotlightCard } from './MotionPrimitives';
import { toWebpThumb } from '../lib/imageUrl';

export default function ArtistCard({ artist, onSelectArtist, onPlayArtist }) {
  const [imgError, setImgError] = useState(false);
  const initials = (artist.name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <SpotlightCard
      tilt
      onClick={() => onSelectArtist(artist.id)}
      className="group rounded-md p-[16px] bg-[#1C1C1C] hover:bg-[#242424] transition-colors duration-200 cursor-pointer"
    >
      <div className="relative aspect-square w-full mb-3.5">
        {artist.avatar && !imgError ? (
          <img
            src={toWebpThumb(artist.avatar, 226)}
            alt={artist.name}
            width={226}
            height={226}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="relative w-full h-full object-cover rounded-full bg-[#242424] transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="relative w-full h-full rounded-full bg-[#242424] flex items-center justify-center text-2xl sm:text-3xl font-bold text-white border border-[#7C7C7C]/30">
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
          className="absolute bottom-1.5 right-1.5 w-10 h-10 rounded-full bg-[#1ED760] text-[#000000] flex items-center justify-center opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-200 hover:scale-105 cursor-pointer btn-lift btn-press btn-focus"
        >
          <Play className="w-4 h-4 fill-[#000000] ml-0.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 min-w-0">
        <h3 className="text-label-md font-label font-spotify-ui text-sm text-white truncate">{artist.name}</h3>
        {artist.verified && (
          <BadgeCheck className="w-4 h-4 text-[#1ED760] shrink-0" />
        )}
      </div>
      <p className="text-xs text-[#B3B3B3] truncate mt-0.5">{artist.genre || 'Artist'}</p>
    </SpotlightCard>
  );
}




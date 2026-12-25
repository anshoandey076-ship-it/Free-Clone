import React, { useState } from 'react';
import { Podcast, Play } from 'lucide-react';
import { SpotlightCard } from './MotionPrimitives';

export default function ShowCard({ show, onSelectShow }) {
  const [imgError, setImgError] = useState(false);

  return (
    <SpotlightCard
      tilt
      onClick={() => onSelectShow(show.id)}
      className="group rounded-md p-[16px] bg-[#1C1C1C] hover:bg-[#242424] transition-colors duration-200 cursor-pointer"
    >
      <div className="relative aspect-square w-full rounded-md overflow-hidden mb-3 bg-[#121212]">
        {show.cover && !imgError ? (
          <img
            src={show.cover}
            alt={`${show.title} podcast cover`}
            width={226}
            height={226}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#242424] text-[#B3B3B3]">
            <Podcast className="w-10 h-10" />
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectShow(show.id);
          }}
          aria-label={`Open podcast ${show.title}`}
          className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1ED760] text-[#000000] flex items-center justify-center opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-200 hover:scale-105 cursor-pointer btn-lift btn-press btn-focus"
        >
          <Play className="w-4 h-4 fill-[#000000] ml-0.5" />
        </button>
      </div>

      <h3 className="text-label-md font-label font-spotify-ui text-white truncate">
        {show.title}
      </h3>
      <p className="text-body-sm text-[#B3B3B3] truncate mt-0.5">
        {show.publisher}
      </p>
      {show.genre && (
        <div className="mt-2.5 pt-2 border-t border-[#7C7C7C]/20">
          <span className="chip truncate max-w-full">{show.genre}</span>
        </div>
      )}
    </SpotlightCard>
  );
}

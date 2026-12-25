import React from 'react';
import { ListMusic } from 'lucide-react';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';

export default function PlaylistCover({
  songs = [],
  accent = '#1ED760',
  className = 'w-36 h-36 sm:w-44 sm:h-44 rounded-md',
  iconClassName = 'w-16 h-16',
  thumbSize = 240,
  alt = 'Playlist cover',
}) {
  const uniqueSongs = [];
  const seen = new Set();

  for (const song of songs) {
    if (!song) continue;
    const cover = song.cover || getFallbackThumb(song.id);
    if (!cover || seen.has(cover)) continue;
    seen.add(cover);
    uniqueSongs.push({ id: song.id, cover, title: song.title || alt });
    if (uniqueSongs.length >= 4) break;
  }

  const handleImgError = (songId) => (e) => {
    if (!e.currentTarget.dataset.fallback && songId) {
      e.currentTarget.dataset.fallback = '1';
      e.currentTarget.src = getFallbackThumb(songId);
    } else {
      e.currentTarget.style.visibility = 'hidden';
    }
  };

  if (uniqueSongs.length === 0) {
    return (
      <div
        className={`${className} bg-[#242424] border border-[#7C7C7C]/30 flex items-center justify-center shrink-0 overflow-hidden`}
      >
        <ListMusic className={iconClassName} style={{ color: accent }} />
      </div>
    );
  }

  if (uniqueSongs.length < 4) {
    const first = uniqueSongs[0];
    return (
      <div
        className={`${className} bg-[#242424] border border-[#7C7C7C]/30 shrink-0 overflow-hidden`}
      >
        <img
          src={toWebpThumb(first.cover, thumbSize)}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleImgError(first.id)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${className} bg-[#242424] border border-[#7C7C7C]/30 grid grid-cols-2 grid-rows-2 shrink-0 overflow-hidden shadow-lg`}
      aria-label={alt}
    >
      {uniqueSongs.slice(0, 4).map((item, idx) => (
        <img
          key={item.id || `${item.cover}-${idx}`}
          src={toWebpThumb(item.cover, thumbSize)}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleImgError(item.id)}
          className="w-full h-full object-cover block"
        />
      ))}
    </div>
  );
}

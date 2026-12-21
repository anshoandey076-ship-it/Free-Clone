import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Mic2, Loader2, Music2 } from 'lucide-react';

function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(regex)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(regex, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const msRaw = m[3] || '0';
      const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10);
      lines.push({ time: mins * 60 + secs + ms / 1000, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackTitle(title = '') {
  return title
    .replace(/\(feat\..*?\)/gi, '')
    .replace(/\[.*?\]/g, '')
    .replace(/\(Official.*?\)/gi, '')
    .replace(/\(Lyric.*?\)/gi, '')
    .trim();
}

export default function LyricsPanel({
  isOpen,
  onClose,
  currentSong,
  currentTime,
  onSeek,
}) {
  const [loading, setLoading] = useState(false);
  const [syncedLines, setSyncedLines] = useState([]);
  const [plainLyrics, setPlainLyrics] = useState('');
  const [error, setError] = useState('');
  const activeLineRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !currentSong) return;
    let cancelled = false;
    setLoading(true);
    setSyncedLines([]);
    setPlainLyrics('');
    setError('');

    const title = cleanTrackTitle(currentSong.title);
    const artist = (currentSong.artist || '').split(',')[0].trim();

    (async () => {
      try {
        const directUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
        let res = await fetch(directUrl);
        let data = res.ok ? await res.json() : null;

        if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
          const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`.trim())}`;
          const sRes = await fetch(searchUrl);
          if (sRes.ok) {
            const list = await sRes.json();
            data =
              list.find((item) => item.syncedLyrics) ||
              list.find((item) => item.plainLyrics) ||
              null;
          }
        }

        if (cancelled) return;
        if (!data) {
          setError('No lyrics found for this track on LRCLIB.');
          return;
        }
        if (data.syncedLyrics) {
          const parsed = parseLrc(data.syncedLyrics);
          if (parsed.length > 0) {
            setSyncedLines(parsed);
            return;
          }
        }
        if (data.plainLyrics) {
          setPlainLyrics(data.plainLyrics);
        } else {
          setError('No lyrics available for this track.');
        }
      } catch {
        if (!cancelled) {
          setError('Could not reach LRCLIB lyrics service.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, currentSong?.id]);

  const activeIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime + 0.25 >= syncedLines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncedLines, currentTime]);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Synced Lyrics"
      className="fixed inset-y-0 right-0 z-50 w-full sm:w-[400px] md:bottom-[90px] bg-[#121212] border-l border-[#7C7C7C]/30 flex flex-col animate-fade-in"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#7C7C7C]/20 bg-[#1C1C1C]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1ED760]/20 flex items-center justify-center shrink-0">
            <Mic2 className="w-4 h-4 text-[#1ED760]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white leading-tight">
              Synced Lyrics
            </h2>
            <p className="text-[11px] text-[#A7A7A7] truncate">
              {currentSong ? `${currentSong.title} · ${currentSong.artist}` : 'Powered by LRCLIB'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lyrics"
          className="p-2 rounded-full text-[#A7A7A7] hover:text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        {!currentSong ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-[#A7A7A7]">
            <Music2 className="w-10 h-10 text-white/15 mb-3" />
            <p className="text-sm font-semibold text-white">No song playing</p>
            <p className="text-xs mt-1">Play a track to load synced lyrics.</p>
          </div>
        ) : loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-[#A7A7A7]">
            <Loader2 className="w-6 h-6 animate-spin text-[#1ED760]" />
            <span className="text-xs font-medium">Searching LRCLIB lyrics...</span>
          </div>
        ) : syncedLines.length > 0 ? (
          <div className="space-y-4 pb-16">
            {syncedLines.map((line, i) => {
              const isActive = i === activeIndex;
              const isPast = i < activeIndex;
              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={isActive ? activeLineRef : null}
                  type="button"
                  onClick={() => onSeek(line.time)}
                  className={`block w-full text-left font-bold transition-colors duration-200 cursor-pointer btn-lift btn-press btn-focus leading-snug ${
                    isActive
                      ? 'text-[#1ED760] text-xl sm:text-2xl scale-[1.01] origin-left'
                      : isPast
                      ? 'text-white/45 hover:text-white/80 text-base sm:text-lg'
                      : 'text-white/70 hover:text-white text-base sm:text-lg'
                  }`}
                >
                  {line.text}
                </button>
              );
            })}
            <p className="pt-4 text-xs text-[#B3B3B3]">
              Lyrics provided by LRCLIB · Click any line to seek
            </p>
          </div>
        ) : plainLyrics ? (
          <div className="space-y-3 pb-16">
            <p className="text-label-sm font-label text-[#1ED760]">
              Plain lyrics (unsynced)
            </p>
            <pre className="whitespace-pre-wrap font-sans text-sm sm:text-base text-white/85 leading-relaxed">
              {plainLyrics}
            </pre>
            <p className="pt-4 text-xs text-[#B3B3B3]">
              Lyrics provided by LRCLIB
            </p>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-[#A7A7A7] px-4">
            <Mic2 className="w-10 h-10 text-white/15 mb-3" />
            <p className="text-sm font-semibold text-white">Lyrics unavailable</p>
            <p className="text-xs mt-1">{error || 'No lyrics found for this track.'}</p>
          </div>
        )}
      </div>
    </div>
  );
}





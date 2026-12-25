import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Pause,
  Play,
  Podcast,
  AlertCircle,
} from 'lucide-react';
import { formatTime } from '../data/musicData';

function EpisodeThumb({ src }) {
  const [failed, setFailed] = React.useState(false);
  return (
    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-sm overflow-hidden bg-[#242424] shrink-0 flex items-center justify-center text-[#B3B3B3]">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={80}
          height={80}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Podcast className="w-6 h-6" />
      )}
    </div>
  );
}

function formatEpisodeDate(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function PodcastShowView({
  showDetail,
  loading,
  error,
  currentSong,
  isPlaying,
  isLoadingAudio,
  savedEpisodeIds = [],
  episodeProgress = {},
  onBack,
  onRetry,
  onPlayEpisode,
  onToggleSaveEpisode,
}) {
  const [visibleCount, setVisibleCount] = React.useState(15);

  React.useEffect(() => {
    setVisibleCount(15);
  }, [showDetail?.show?.id]);

  if (loading) {
    return (
      <div className="p-6 flex items-center gap-3 text-[#B3B3B3]">
        <Loader2 className="w-5 h-5 animate-spin text-[#1ED760]" />
        <span>Loading podcast episodes...</span>
      </div>
    );
  }

  if (error || !showDetail?.show) {
    return (
      <div className="p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="btn-tertiary px-0 btn-lift btn-press btn-focus"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <div className="bg-[#1C1C1C] border border-[#FF4D4D] rounded-md p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" />
          <div className="space-y-3">
            <p className="text-body-md text-white">
              Could not load this podcast{error ? ` (${error})` : ''}.
            </p>
            {onRetry && (
              <button type="button" onClick={onRetry} className="btn-secondary h-[40px] px-5 btn-lift btn-press btn-focus">
                Retry
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const { show, episodes = [] } = showDetail;

  return (
    <div className="pb-12 animate-fade-in">
      {/* Header */}
      <div className="bg-[#1C1C1C] border-b border-[#7C7C7C]/20 px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <button type="button" onClick={onBack} className="btn-tertiary px-0 mb-4 btn-lift btn-press btn-focus">
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-md overflow-hidden bg-[#242424] shrink-0">
            {show.cover ? (
              <img
                src={show.cover}
                alt={show.title}
                width={176}
                height={176}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#B3B3B3]">
                <Podcast className="w-12 h-12" />
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-2">
            <span className="chip">{show.genre || 'Podcast'}</span>
            <h1 className="text-headline-display font-spotify-title text-white">
              {show.title}
            </h1>
            <p className="text-body-lg text-[#B3B3B3]">{show.publisher}</p>
            {show.description && (
              <p className="text-body-sm text-[#B3B3B3] max-w-2xl line-clamp-3">
                {show.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Episodes */}
      <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-headline-lg font-spotify-title text-white">
            All episodes
          </h2>
          <span className="text-caption text-[#B3B3B3]">
            {episodes.length} {episodes.length === 1 ? 'episode' : 'episodes'}
          </span>
        </div>

        {episodes.length === 0 ? (
          <div className="bg-[#1C1C1C] rounded-md p-8 text-center text-[#B3B3B3]">
            No playable audio episodes found in this feed.
          </div>
        ) : (
          <div className="space-y-3">
            {episodes.slice(0, visibleCount).map((ep) => {
              const isCurrent = currentSong?.id === ep.id;
              const isSaved = savedEpisodeIds.includes(ep.id);
              const progress = episodeProgress[ep.id] || 0;
              const pct =
                ep.duration > 0 ? Math.min(100, Math.round((progress / ep.duration) * 100)) : 0;

              return (
                <article
                  key={ep.id}
                  onClick={() => onPlayEpisode(ep, episodes)}
                  className={`rounded-md p-4 transition-colors cursor-pointer flex gap-4 ${
                    isCurrent
                      ? 'bg-[#242424] ring-1 ring-[#1ED760]/40'
                      : 'bg-[#1C1C1C] hover:bg-[#242424]'
                  }`}
                >
                  <EpisodeThumb src={ep.cover || show.cover} />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3
                      className={`text-label-lg font-label leading-snug ${
                        isCurrent ? 'text-[#1ED760]' : 'text-white'
                      }`}
                    >
                      {ep.title}
                    </h3>
                    {ep.description && (
                      <p className="text-body-sm text-[#B3B3B3] line-clamp-2">
                        {ep.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayEpisode(ep, episodes);
                        }}
                        aria-label={isCurrent && isPlaying ? `Pause ${ep.title}` : `Play ${ep.title}`}
                        className="w-9 h-9 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer btn-lift btn-press btn-focus"
                      >
                        {isCurrent && isLoadingAudio ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#000000]" />
                        ) : isCurrent && isPlaying ? (
                          <Pause className="w-4 h-4 fill-[#000000]" />
                        ) : (
                          <Play className="w-4 h-4 fill-[#000000] ml-0.5" />
                        )}
                      </button>

                      <span className="text-caption text-[#B3B3B3]">
                        {[formatEpisodeDate(ep.publishedAt), ep.duration > 0 ? formatTime(ep.duration) : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>

                      {pct > 0 && (
                        <div className="flex items-center gap-2 min-w-[90px]">
                          <div className="h-1 flex-1 rounded-full bg-[#7C7C7C]/40 overflow-hidden">
                            <div
                              className="h-full bg-[#1ED760]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-[#B3B3B3] tabular-nums">{pct}%</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSaveEpisode(ep);
                        }}
                        aria-label={isSaved ? 'Remove saved episode' : 'Save episode'}
                        className="ml-auto p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-4 h-4 text-[#1ED760]" />
                        ) : (
                          <Bookmark className="w-4 h-4 text-[#B3B3B3] hover:text-white" />
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {episodes.length > visibleCount && (
              <div className="pt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 15)}
                  className="btn-secondary h-[40px] px-6 text-xs btn-lift btn-press btn-focus"
                >
                  Load more episodes ({episodes.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { lazy, Suspense } from 'react';

// Route-heavy views are code-split so their modules load on demand instead of
// being part of the initial bundle. Suspense handles the in-flight chunk.
export const NowPlayingFullscreen = lazy(() => import('./NowPlayingFullscreen'));
export const PodcastShowView = lazy(() => import('./PodcastShowView'));
export const PlaylistModal = lazy(() => import('./PlaylistModal'));

export function LazySuspense({ children, fallback = null }) {
  return (
    <Suspense fallback={fallback ?? <div className="animate-fade-in" aria-hidden="true" />}>
      <div className="animate-fade-in">{children}</div>
    </Suspense>
  );
}
import { lazy, Suspense } from 'react';

// Route-heavy views and secondary modals are code-split so their modules load
// on demand instead of bloating the initial bundle.
export const NowPlayingFullscreen = lazy(() => import('./NowPlayingFullscreen'));
export const PlaylistModal = lazy(() => import('./PlaylistModal'));
export const AuthModal = lazy(() => import('./AuthModal'));
export const EqualizerPanel = lazy(() => import('./EqualizerPanel'));
export const LyricsPanel = lazy(() => import('./LyricsPanel'));
export const ShareSheet = lazy(() => import('./ShareSheet'));
export const OnboardingModal = lazy(() => import('./OnboardingModal'));
export const NowPlayingPanel = lazy(() => import('./NowPlayingPanel'));
export const DynamicIsland = lazy(() => import('./DynamicIsland'));
export const NotFound = lazy(() => import('./NotFound'));
export const PodcastShowView = lazy(() => import('./PodcastShowView'));
export const AccountView = lazy(() => import('./AccountView'));
export const SupportView = lazy(() =>
  import('./InfoPages').then((m) => ({ default: m.SupportView }))
);
export const LegalView = lazy(() =>
  import('./InfoPages').then((m) => ({ default: m.LegalView }))
);

export function LazySuspense({ children, fallback = null }) {
  // Render children directly inside Suspense without a transformed wrapper div so
  // position: fixed overlays/modals inside keep the viewport as their containing block.
  return <Suspense fallback={fallback}>{children}</Suspense>;
}
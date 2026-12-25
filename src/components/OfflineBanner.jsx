import { WifiOff } from 'lucide-react';

/**
 * Non-intrusive global offline banner that keeps cached content visible.
 */
export default function OfflineBanner({
  isOnline,
  message = 'You are offline — cached home feed, playlists, and liked songs remain available.',
  className = '',
}) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`z-30 flex items-center justify-center gap-2 bg-[#242424] border-b border-white/10 px-4 py-1.5 text-xs text-[#E5E5E5] ${className}`}
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F0D24A] shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

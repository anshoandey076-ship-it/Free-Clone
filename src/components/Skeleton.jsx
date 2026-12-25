const roundedClasses = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  full: 'rounded-full',
};

export default function Skeleton({
  className = '',
  width,
  height,
  rounded = 'md',
  label,
  animated = true,
}) {
  const style = {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
  };

  return (
    <div
      className={`skeleton ${animated ? 'skeleton-shimmer' : ''} ${roundedClasses[rounded] || 'rounded-md'} ${className}`}
      style={style}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-busy={label ? 'true' : undefined}
    />
  );
}

export function ArtistViewSkeleton() {
  return (
    <div className="pb-10" role="status" aria-label="Loading artist">
      <div className="bg-[#1C1C1C] border-b border-white/[0.08] px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <Skeleton className="h-8 w-20 mb-5" rounded="full" />
        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <Skeleton className="w-36 h-36 sm:w-44 sm:h-44 shrink-0" rounded="full" />
          <div className="space-y-3 flex-1 max-w-md">
            <Skeleton className="h-4 w-28" rounded="full" />
            <Skeleton className="h-8 w-64" rounded="md" />
            <Skeleton className="h-4 w-40" rounded="md" />
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        <div className="flex gap-3">
          <Skeleton className="h-12 w-36" rounded="full" />
          <Skeleton className="h-12 w-28" rounded="full" />
        </div>
        <div className="space-y-2 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-2 rounded-md">
              <Skeleton className="w-10 h-10 shrink-0" rounded="sm" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-48" rounded="sm" />
                <Skeleton className="h-3 w-32" rounded="sm" />
              </div>
              <Skeleton className="h-3 w-10 shrink-0" rounded="sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SongSkeletonGrid({ count = 10 }) {
  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
      role="status"
      aria-label="Loading songs"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-[#1C1C1C] rounded-md p-3">
          <Skeleton className="aspect-square w-full mb-3" rounded="md" />
          <Skeleton className="h-3.5 w-3/4 mb-2" rounded="sm" />
          <Skeleton className="h-3 w-1/2" rounded="sm" />
        </div>
      ))}
    </div>
  );
}

export function ArtistSkeletonGrid({ count = 5 }) {
  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
      role="status"
      aria-label="Loading artists"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-[#1C1C1C] rounded-md p-3">
          <Skeleton className="aspect-square w-full mb-3" rounded="full" />
          <Skeleton className="h-3.5 w-3/4 mb-1.5" rounded="sm" />
          <Skeleton className="h-3 w-1/2" rounded="sm" />
        </div>
      ))}
    </div>
  );
}

export function TrackListSkeleton({ count = 6 }) {
  return (
    <div className="space-y-1.5" role="status" aria-label="Loading tracks">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-2.5 py-2 rounded-md">
          <Skeleton className="w-6 h-3.5 shrink-0" rounded="sm" />
          <Skeleton className="w-10 h-10 shrink-0" rounded="sm" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-48 max-w-full" rounded="sm" />
            <Skeleton className="h-3 w-32 max-w-full" rounded="sm" />
          </div>
          <Skeleton className="w-10 h-3 shrink-0" rounded="sm" />
        </div>
      ))}
    </div>
  );
}

export function PodcastShowSkeleton() {
  return (
    <div className="pb-12" role="status" aria-label="Loading podcast">
      <div className="bg-[#1C1C1C] border-b border-white/[0.08] px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <Skeleton className="h-8 w-20 mb-4" rounded="full" />
        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <Skeleton className="w-36 h-36 sm:w-44 sm:h-44 shrink-0" rounded="md" />
          <div className="space-y-3 flex-1 max-w-lg">
            <Skeleton className="h-5 w-24" rounded="full" />
            <Skeleton className="h-8 w-72" rounded="md" />
            <Skeleton className="h-4 w-44" rounded="md" />
            <Skeleton className="h-4 w-full" rounded="md" />
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 lg:px-8 pt-6 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-md p-4 bg-[#1C1C1C] flex gap-4">
            <Skeleton className="w-16 h-16 sm:w-20 sm:h-20 shrink-0" rounded="sm" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-4 w-3/4" rounded="sm" />
              <Skeleton className="h-3 w-full" rounded="sm" />
              <Skeleton className="h-3 w-1/3" rounded="sm" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
import Button from './Button';

/**
 * Reusable empty state for lists, libraries, searches, and views with no data yet.
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
}) {
  return (
    <div
      className={`rounded-md bg-[#1C1C1C] border border-white/[0.08] px-6 py-10 flex flex-col items-center justify-center text-center gap-3 ${className}`}
    >
      {Icon && (
        <div
          className="w-12 h-12 rounded-full bg-[#242424] border border-white/[0.08] flex items-center justify-center text-[#1ED760]"
          aria-hidden="true"
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
      <div className="space-y-1 max-w-md">
        {title && (
          <h3 className="text-base font-bold text-white text-balance">{title}</h3>
        )}
        {description && (
          <p className="text-sm text-[#B3B3B3] text-pretty">{description}</p>
        )}
      </div>
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          {actionLabel && onAction && (
            <Button variant="accent" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="secondary" size="md" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

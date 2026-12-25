import { AlertCircle, RefreshCw, X } from 'lucide-react';
import Button from './Button';

/**
 * Reusable error state with plain-language explanation and direct recovery action.
 * Supports `variant="banner"` (inline alert) and `variant="card"` (empty/failed view).
 */
export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  secondaryLabel,
  onSecondary,
  onDismiss,
  variant = 'banner',
  className = '',
}) {
  if (variant === 'card') {
    return (
      <div
        role="alert"
        className={`rounded-md bg-[#1C1C1C] border border-[#FF4D4D]/45 px-6 py-8 flex flex-col items-center justify-center text-center gap-3 ${className}`}
      >
        <div
          className="w-12 h-12 rounded-full bg-[#2A1A1A] border border-[#FF4D4D]/40 flex items-center justify-center text-[#FF4D4D]"
          aria-hidden="true"
        >
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-bold text-white">{title}</h3>
          {message && (
            <p className="text-sm text-[#B3B3B3] break-words text-pretty">{message}</p>
          )}
        </div>
        {(onRetry || onSecondary) && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {onRetry && (
              <Button variant="danger" size="md" onClick={onRetry}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{retryLabel}</span>
              </Button>
            )}
            {onSecondary && secondaryLabel && (
              <Button variant="secondary" size="md" onClick={onSecondary}>
                {secondaryLabel}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`rounded-md bg-[#1C1C1C] border border-[#FF4D4D]/60 p-3.5 text-white flex items-start gap-3 ${className}`}
    >
      <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-label-sm font-label text-white">{title}</p>
        {message && (
          <p className="text-body-sm text-[#B3B3B3] mt-0.5 break-words">{message}</p>
        )}
        {(onRetry || onSecondary) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {onRetry && (
              <Button variant="danger" size="sm" onClick={onRetry}>
                <RefreshCw className="w-3 h-3" />
                <span>{retryLabel}</span>
              </Button>
            )}
            {onSecondary && secondaryLabel && (
              <Button variant="secondary" size="sm" onClick={onSecondary}>
                {secondaryLabel}
              </Button>
            )}
          </div>
        )}
      </div>
      {onDismiss && (
        <Button
          variant="ghost"
          size="iconSm"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="w-7 h-7 shrink-0"
        >
          <X className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}

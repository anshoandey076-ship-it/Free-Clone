import { X } from 'lucide-react';
import Button from './Button';

/**
 * Interruptible bottom-center notification toast with optional action (e.g., Undo) and dismiss button.
 */
export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="fixed bottom-[156px] md:bottom-[104px] left-1/2 -translate-x-1/2 z-50 pl-4 pr-2 py-1.5 rounded-full bg-[#242424] text-white border border-[#1ED760]/40 text-xs font-semibold flex items-center gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-fade-in max-w-[calc(100vw-24px)]"
    >
      <span className="w-2 h-2 rounded-full bg-[#1ED760] shrink-0" aria-hidden="true" />
      <span className="truncate">{toast.text}</span>
      {toast.actionLabel && (
        <Button
          variant="accent"
          size="sm"
          onClick={() => {
            toast.onAction?.();
            onDismiss?.();
          }}
          className="h-6 px-2.5 text-[11px] font-bold shrink-0"
        >
          {toast.actionLabel}
        </Button>
      )}
      <Button
        variant="ghost"
        size="iconSm"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="w-6 h-6 shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

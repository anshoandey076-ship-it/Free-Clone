import { forwardRef, useId } from 'react';
import { Check, Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#FFFFFF] hover:bg-[#F2F2F2] text-[#000000] border border-transparent shadow-[0_2px_12px_rgba(255,255,255,0.12)]',
  accent:
    'bg-[#1ED760] hover:bg-[#19C455] text-[#000000] border border-transparent',
  secondary:
    'bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.12] hover:border-white/[0.22]',
  ghost:
    'bg-transparent hover:bg-white/[0.08] text-[#B3B3B3] hover:text-white border border-transparent',
  danger:
    'bg-[#2A1A1A] hover:bg-[#3A1E1E] text-[#FF6B6B] border border-[#FF4D4D]/45 hover:border-[#FF4D4D]',
  icon:
    'bg-white/[0.04] hover:bg-white/[0.1] text-[#B3B3B3] hover:text-white border border-white/[0.08] rounded-full',
  pill:
    'bg-[#242424] hover:bg-[#2E2E2E] text-[#E5E5E5] hover:text-white border border-white/[0.08] rounded-full',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-full',
  md: 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-full',
  lg: 'h-12 px-6 text-sm gap-2 rounded-full',
  iconSm: 'w-8 h-8 p-0 rounded-full',
  iconMd: 'w-9 h-9 p-0 rounded-full',
  iconLg: 'w-10 h-10 p-0 rounded-full',
};

/**
 * Unified 7-state Button primitive:
 * Default, Hover, Pressed, Focus, Loading (locked size), Disabled (reason), Success (check morph).
 */
const Button = forwardRef(function Button(
  {
    children,
    variant = 'secondary',
    size = 'md',
    loading = false,
    success = false,
    successLabel,
    disabled = false,
    disabledReason,
    fullWidth = false,
    type = 'button',
    className = '',
    title,
    ...rest
  },
  ref
) {
  const reasonId = useId();
  const isDisabled = disabled || loading;
  const showReason = disabled && !loading && Boolean(disabledReason);
  const resolvedSize =
    variant === 'icon' && (size === 'sm' || size === 'md' || size === 'lg')
      ? size === 'sm'
        ? 'iconSm'
        : size === 'lg'
        ? 'iconLg'
        : 'iconMd'
      : size;

  const classes = [
    'relative inline-flex items-center justify-center font-semibold whitespace-nowrap select-none overflow-hidden',
    'transition-[background-color,border-color,color,transform,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
    'btn-lift btn-press btn-focus',
    success
      ? 'bg-[#1ED760] text-[#000000] border border-[#1ED760] pointer-events-none'
      : VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary,
    SIZE_CLASSES[resolvedSize] || SIZE_CLASSES.md,
    fullWidth ? 'w-full' : '',
    isDisabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer',
    loading ? 'pointer-events-none cursor-wait' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
        aria-describedby={showReason ? reasonId : rest['aria-describedby']}
        data-loading={loading || undefined}
        data-success={success || undefined}
        data-disabled-reason={showReason ? disabledReason : undefined}
        title={showReason ? disabledReason : title}
        className={classes}
        {...rest}
      >
        {/* Sizer preserves exact button width & height across default / loading / success */}
        <span
          className={`inline-flex items-center justify-center [gap:inherit] ${
            loading || success ? 'invisible' : ''
          }`}
          aria-hidden={loading || success || undefined}
        >
          {children}
        </span>

        {loading && (
          <span
            className="absolute inset-0 flex items-center justify-center"
            aria-label="Loading"
          >
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          </span>
        )}

        {success && !loading && (
          <span
            className="absolute inset-0 flex items-center justify-center gap-1.5"
            aria-live="polite"
          >
            <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            {successLabel && <span>{successLabel}</span>}
          </span>
        )}
      </button>
      {showReason && (
        <span id={reasonId} className="sr-only">
          {disabledReason}
        </span>
      )}
    </>
  );
});

export default Button;

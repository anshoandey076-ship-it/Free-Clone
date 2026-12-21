import { useId } from 'react';

export default function ActionButton({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  loading = false,
  success = false,
  disabled = false,
  disabledReason,
  className = '',
  fullWidth = true,
  minWidth,
  progress = true,
  ...rest
}) {
  const reasonId = useId();
  const isDisabled = disabled || loading;
  const showReason = disabled && !loading && Boolean(disabledReason);
  const classes = [
    'action-button',
    `action-button--${variant}`,
    fullWidth ? 'action-button--wide' : '',
    loading ? 'is-loading' : '',
    success ? 'is-success' : '',
    disabled ? 'is-disabled' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const buttonEl = (
    <button
      type={type}
      className={classes}
      onClick={onClick}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      aria-describedby={showReason ? reasonId : rest['aria-describedby']}
      style={minWidth ? { minWidth } : undefined}
      {...rest}
    >
      <span className="action-button__content">
        <span className="action-button__sizer inline-flex items-center justify-center gap-2.5" aria-hidden="true">
          {children}
        </span>
        <span className="action-button__label">
          {loading && <span className="action-button__spinner" aria-hidden="true" />}
          {success && !loading && (
            <span className="action-button__check" aria-hidden="true">
              ✓
            </span>
          )}
          <span className="inline-flex items-center justify-center gap-2.5">{children}</span>
        </span>
      </span>
      {loading && progress && (
        <span className="action-button__progress" aria-hidden="true">
          <span />
        </span>
      )}
    </button>
  );

  if (!showReason) return buttonEl;

  return (
    <div className={fullWidth ? 'w-full' : 'inline-flex flex-col items-start'}>
      {buttonEl}
      <p id={reasonId} className="action-button__reason">
        {disabledReason}
      </p>
    </div>
  );
}
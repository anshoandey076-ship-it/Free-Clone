import { useEffect, useId, useRef, useState } from 'react';

export function getHoldProgress(elapsed, holdMs) {
  if (!Number.isFinite(holdMs) || holdMs <= 0) return 100;
  return Math.min(100, Math.max(0, (elapsed / holdMs) * 100));
}

export function getDrainProgress(current, elapsed, drainMs = 260) {
  if (!Number.isFinite(drainMs) || drainMs <= 0) return 0;
  const start = Math.max(0, Math.min(100, Number(current) || 0));
  const ratio = Math.min(1, Math.max(0, elapsed / drainMs));
  return start * (1 - ratio * ratio);
}

export default function HoldConfirm({
  children,
  onConfirm,
  holdMs = 900,
  drainMs = 260,
  disabled = false,
  disabledReason,
  className = '',
  ariaLabel = 'Hold to confirm',
}) {
  const reasonId = useId();
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const frameRef = useRef(null);
  const reducedTimerRef = useRef(null);
  const startedRef = useRef(0);
  const progressRef = useRef(0);
  const cancelledRef = useRef(false);

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const cancelFrame = () => {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (reducedTimerRef.current) {
      clearTimeout(reducedTimerRef.current);
      reducedTimerRef.current = null;
    }
  };

  const drain = () => {
    cancelFrame();
    const from = progressRef.current;
    if (from <= 0 || prefersReducedMotion()) {
      progressRef.current = 0;
      setProgress(0);
      return;
    }
    const drainStart = performance.now();
    const step = () => {
      const next = getDrainProgress(from, performance.now() - drainStart, drainMs);
      progressRef.current = next;
      setProgress(next);
      if (next > 0.5) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        progressRef.current = 0;
        setProgress(0);
        frameRef.current = null;
      }
    };
    frameRef.current = requestAnimationFrame(step);
  };

  const stop = (commit) => {
    cancelFrame();
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setHolding(false);
      drain();
      return;
    }
    setHolding(false);
    if (commit && !disabled) {
      progressRef.current = 0;
      setProgress(0);
      onConfirm?.();
      return;
    }
    drain();
  };

  const start = () => {
    if (disabled) return;
    cancelFrame();
    cancelledRef.current = false;
    startedRef.current = performance.now();
    setHolding(true);

    if (prefersReducedMotion()) {
      progressRef.current = 100;
      setProgress(100);
      reducedTimerRef.current = setTimeout(() => stop(true), Math.max(0, holdMs));
      return;
    }

    progressRef.current = 0;
    setProgress(0);

    const tick = () => {
      const value = getHoldProgress(performance.now() - startedRef.current, holdMs);
      progressRef.current = value;
      setProgress(value);
      if (value < 100) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        stop(true);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => cancelFrame();
  }, []);

  const showReason = disabled && Boolean(disabledReason);

  return (
    <>
    <button
      type="button"
      className={`hold-confirm ${holding ? 'is-holding' : ''} ${className}`}
      disabled={disabled}
      aria-describedby={showReason ? reasonId : undefined}
      data-disabled-reason={showReason ? disabledReason : undefined}
      title={showReason ? disabledReason : ariaLabel}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        start();
      }}
      onPointerUp={() => stop(false)}
      onPointerCancel={() => stop(false)}
      onPointerLeave={() => stop(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          cancelledRef.current = true;
          stop(false);
          return;
        }
        if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
          event.preventDefault();
          start();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === ' ' || event.key === 'Enter') stop(false);
      }}
      aria-label={ariaLabel}
    >
      <span className="hold-confirm__label">{children}</span>
      <span
        className="hold-confirm__progress"
        style={{ transform: `scaleX(${progress / 100})` }}
        aria-hidden="true"
      />
      <span className="sr-only" aria-live="polite">
        {holding ? `Keep holding for ${Math.max(0, Math.ceil((100 - progress) / 100 * (holdMs / 1000)))} seconds` : ''}
      </span>
    </button>
    {showReason && (
      <span id={reasonId} className="sr-only">
        {disabledReason}
      </span>
    )}
    </>
  );
}
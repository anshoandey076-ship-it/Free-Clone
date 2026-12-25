import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Provides localized loading + temporary checkmark success state for action buttons
 * without shifting layout or leaving stale timers after unmount.
 */
export function useButtonFeedback(durationMs = 1100) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success'
  const timerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerSuccess = useCallback(() => {
    if (!mountedRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus('success');
    timerRef.current = setTimeout(() => {
      if (mountedRef.current) setStatus('idle');
    }, durationMs);
  }, [durationMs]);

  const run = useCallback(
    async (fn) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      try {
        const result = fn?.();
        if (result && typeof result.then === 'function') {
          if (mountedRef.current) setStatus('loading');
          await result;
        }
        triggerSuccess();
      } catch (err) {
        if (mountedRef.current) setStatus('idle');
        throw err;
      }
    },
    [triggerSuccess]
  );

  return {
    status,
    isLoading: status === 'loading',
    isSuccess: status === 'success',
    triggerSuccess,
    run,
  };
}

import { useCallback, useRef } from 'react';

export default function MagneticButton({
  children,
  containerRef,
  strength = 0.18,
  className = '',
  ...rest
}) {
  const innerRef = useRef(null);

  const setRef = (node) => {
    innerRef.current = node;
    if (containerRef) containerRef.current = node;
  };

  const reset = useCallback(() => {
    if (innerRef.current) innerRef.current.style.transform = '';
  }, []);

  const onPointerMove = useCallback(
    (event) => {
      if (typeof window === 'undefined') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      if (window.matchMedia?.('(pointer: coarse)').matches) return;
      const el = innerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const y = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const maxOffset = 6;
      const dx = Math.max(-maxOffset, Math.min(maxOffset, x * strength * 28));
      const dy = Math.max(-maxOffset, Math.min(maxOffset, y * strength * 28));
      el.style.transition = 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)';
      el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    },
    [strength]
  );

  return (
    <span
      ref={setRef}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      onPointerCancel={reset}
      className={className}
      {...rest}
    >
      {children}
    </span>
  );
}
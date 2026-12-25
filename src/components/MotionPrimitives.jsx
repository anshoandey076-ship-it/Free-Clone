import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Heart } from 'lucide-react';

/**
 * Liquid-filling heart toggle with subtle slosh + settle animation on like.
 */
export function LiquidHeartButton({
  active,
  onClick,
  className = '',
  iconClassName = 'w-4 h-4',
  activeLabel = 'Remove from Liked Songs',
  inactiveLabel = 'Save to Liked Songs',
  ...rest
}) {
  const [pulse, setPulse] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const handleClick = (e) => {
    if (!active) {
      setPulse(false);
      window.requestAnimationFrame(() => setPulse(true));
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setPulse(false), 520);
    }
    onClick?.(e);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? activeLabel : inactiveLabel}
      aria-pressed={active}
      className={`liquid-heart ${active ? 'is-active' : ''} ${pulse ? 'is-sloshing' : ''} ${className}`}
      {...rest}
    >
      <Heart className={`${iconClassName} liquid-heart__icon ${active ? 'fill-current' : ''}`} />
    </button>
  );
}

/**
 * Title-attached like indicator: hidden until the row/card is hovered,
 * a heart that morphs into a green tick when the user shows interest.
 */
export function TitleLikeMorph({
  liked,
  onLike,
  className = '',
  label,
}) {
  const [justLiked, setJustLiked] = useState(false);

  const handleClick = (e) => {
    e.stopPropagation();
    if (!liked) {
      setJustLiked(true);
      window.setTimeout(() => setJustLiked(false), 450);
    }
    onLike?.();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={
        label || (liked ? 'Remove from Liked Songs' : 'Save to Liked Songs')
      }
      aria-pressed={liked}
      className={`relative w-4 h-4 shrink-0 rounded-full overflow-hidden text-[#B3B3B3] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 cursor-pointer ${className}`}
    >
      <Heart
        className={`absolute inset-0 m-auto w-3.5 h-3.5 transition-all duration-200 ${
          liked ? 'scale-50 opacity-0' : 'scale-100 opacity-100 hover:scale-110'
        } ${justLiked ? 'scale-125' : ''}`}
      />
      <Check
        className={`absolute inset-0 m-auto w-3.5 h-3.5 text-[#1ED760] transition-all duration-200 ${
          liked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        }`}
      />
    </button>
  );
}

/**
 * Smooth animated counter for library/playlist stats.
 */
export function CountUpNumber({ value, duration = 420, className = '' }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplay(target);
      return undefined;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      prevRef.current = target;
      return undefined;
    }
    const startVal = prevRef.current;
    const diff = target - startVal;
    if (diff === 0) return undefined;

    const startTime = performance.now();
    let frame = null;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + diff * eased));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return <span className={`tabular-nums ${className}`}>{display.toLocaleString()}</span>;
}

/**
 * Subtle mouse-tracking radial spotlight + velocity-aware tilt (fine pointer only).
 */
export function SpotlightCard({ children, className = '', tilt = false, ...rest }) {
  const ref = useRef(null);
  const lastPosRef = useRef({ x: 0, y: 0, t: 0 });

  const handlePointerMove = useCallback(
    (e) => {
      if (typeof window === 'undefined') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      if (window.matchMedia?.('(pointer: coarse)').matches) return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty('--spot-x', `${x}px`);
      el.style.setProperty('--spot-y', `${y}px`);
      if (tilt) {
        const now = performance.now();
        const dt = Math.max(8, now - lastPosRef.current.t);
        const vx = Math.max(-1, Math.min(1, ((e.clientX - lastPosRef.current.x) / dt) * 0.6));
        const vy = Math.max(-1, Math.min(1, ((e.clientY - lastPosRef.current.y) / dt) * 0.6));
        lastPosRef.current = { x: e.clientX, y: e.clientY, t: now };
        const nx = (x / rect.width - 0.5) * 2;
        const ny = (y / rect.height - 0.5) * 2;
        const rx = Math.max(-2.8, Math.min(2.8, -ny * 2.0 - vy * 0.8));
        const ry = Math.max(-2.8, Math.min(2.8, nx * 2.0 + vx * 0.8));
        el.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }
    },
    [tilt]
  );

  const handlePointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = '';
  }, []);

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      className={`spotlight-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * IntersectionObserver-based scroll reveal hook for below-the-fold sections.
 */
export function useScrollReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '80px 0px', threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, visible];
}

export function ScrollRevealSection({ children, className = '' }) {
  const [ref, visible] = useScrollReveal();
  return (
    <div
      ref={ref}
      className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Lightweight FLIP position transition for sorted/reordered list rows.
 * Respects prefers-reduced-motion and interrupts cleanly on rapid updates.
 */
export function FlipListItem({ sortKey, children, className = '' }) {
  const ref = useRef(null);
  const prevTopRef = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const prevTop = prevTopRef.current;
    prevTopRef.current = rect.top;

    if (prevTop === null || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const deltaY = prevTop - rect.top;
    if (Math.abs(deltaY) < 2 || Math.abs(deltaY) > 900) return;

    el.style.transition = 'none';
    el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
    el.getBoundingClientRect(); // commit inverted position
    el.style.transition = 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)';
    el.style.transform = '';
  }, [sortKey]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

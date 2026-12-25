import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export default function GlideTabs({
  tabs,
  value,
  onChange,
  id,
  ariaLabel = 'Auth mode',
  disabledValue = null,
}) {
  const trackRef = useRef(null);
  const buttonRefs = useRef(new Map());
  const [indicator, setIndicator] = useState({ left: 0, width: 0, baseWidth: 1 });

  const measure = useCallback(() => {
    const track = trackRef.current;
    const active = buttonRefs.current.get(value);
    if (!track || !active) return;
    const trackRect = track.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const next = {
      left: activeRect.left - trackRect.left,
      width: activeRect.width,
      baseWidth: track.clientWidth / Math.max(1, tabs.length),
    };
    setIndicator((prev) =>
      prev.left === next.left &&
      prev.width === next.width &&
      prev.baseWidth === next.baseWidth
        ? prev
        : next
    );
  }, [value, tabs.length]);

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(() => measure());
    if (trackRef.current) observer.observe(trackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === value)
  );

  return (
    <div
      ref={trackRef}
      className="glide-tabs"
      role="group"
      aria-label={ariaLabel}
    >
      <span
        className="glide-tabs__pill"
        aria-hidden="true"
        style={{
          width: `${100 / Math.max(1, tabs.length)}%`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {tabs.map((tab) => {
        const active = tab.id === value;
        const disabled = disabledValue !== null && tab.id === disabledValue;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) buttonRefs.current.set(tab.id, node);
              else buttonRefs.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            onClick={() => !disabled && onChange(tab.id)}
            className={`glide-tabs__btn ${active ? 'is-active' : ''}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Gliding pill bar for variable-length filter tabs (Home / Search).
 */
export function GlidePillNav({ tabs, value, onChange, ariaLabel = 'Filters', className = '' }) {
  const trackRef = useRef(null);
  const btnRefs = useRef(new Map());
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  const measure = useCallback(() => {
    const track = trackRef.current;
    const active = btnRefs.current.get(value);
    if (!track || !active) return;
    setPill({
      left: active.offsetLeft,
      width: active.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`glide-pill-nav ${className}`}
    >
      {pill.ready && (
        <span
          aria-hidden="true"
          className="glide-pill-nav__indicator"
          style={{
            width: pill.width,
            transform: `translate3d(${pill.left}px, 0, 0)`,
          }}
        />
      )}
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) btnRefs.current.set(tab.id, node);
              else btnRefs.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`glide-pill-nav__btn btn-focus ${active ? 'is-active' : ''}`}
          >
            {Icon && (
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#000000]' : 'text-[#B3B3B3]'}`} />
            )}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
import { describe, it, expect } from 'vitest';
import { getHoldProgress, getDrainProgress } from '../src/components/HoldConfirm.jsx';

describe('hold-to-confirm progress', () => {
  it('clamps progress at both ends', () => {
    expect(getHoldProgress(0, 900)).toBe(0);
    expect(getHoldProgress(450, 900)).toBe(50);
    expect(getHoldProgress(900, 900)).toBe(100);
    expect(getHoldProgress(2000, 900)).toBe(100);
    expect(getHoldProgress(-100, 900)).toBe(0);
  });

  it('handles invalid durations without dividing by zero', () => {
    expect(getHoldProgress(10, 0)).toBe(100);
    expect(getHoldProgress(10, NaN)).toBe(100);
  });

  it('drains smoothly back to zero on early release', () => {
    expect(getDrainProgress(80, 0, 260)).toBe(80);
    expect(getDrainProgress(80, 130, 260)).toBe(60);
    expect(getDrainProgress(80, 260, 260)).toBe(0);
    expect(getDrainProgress(80, 500, 260)).toBe(0);
    expect(getDrainProgress(50, 10, 0)).toBe(0);
  });
});
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

describe('7-state button system', () => {
  it('defines universal default, hover, active/pressed, and focus-visible rules for all buttons', () => {
    expect(css).toContain(':where(button:not(:disabled):not([aria-disabled="true"]))');
    expect(css).toContain('cursor: pointer;');
    expect(css).toContain('translateY(-1px)');
    expect(css).toContain('scale(0.96)');
    expect(css).toContain(':where(button):focus-visible');
  });

  it('defines width-preserving loading, disabled reason tooltip, and success checkmark states', () => {
    expect(css).toContain('button[data-loading="true"]');
    expect(css).toContain('button[data-disabled-reason]:disabled:hover::after');
    expect(css).toContain('content: attr(data-disabled-reason)');
    expect(css).toContain('button[data-success="true"]');
    expect(css).toContain('content: "✓"');
  });

  it('keeps reduced-motion guards for button transforms and animations', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('button[data-loading="true"]::after { animation: none !important; }');
    expect(css).toContain('button[data-success="true"]::after { animation: none !important; }');
  });
});

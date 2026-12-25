import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (p) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('shared UI primitives', () => {
  it('Button exposes all 7 interaction states and accessible disabled reasons', () => {
    const src = read('src/components/Button.jsx');
    expect(src).toContain('btn-lift btn-press btn-focus');
    expect(src).toContain('aria-busy={loading || undefined}');
    expect(src).toContain('aria-describedby={showReason ? reasonId');
    expect(src).toContain('data-disabled-reason={showReason ? disabledReason : undefined}');
    expect(src).toContain('data-success={success || undefined}');
    expect(src).toContain('[gap:inherit]');
  });

  it('HoldConfirm supports disabledReason tooltip and ARIA description', () => {
    const src = read('src/components/HoldConfirm.jsx');
    expect(src).toContain('disabledReason');
    expect(src).toContain('aria-describedby={showReason ? reasonId : undefined}');
    expect(src).toContain('data-disabled-reason={showReason ? disabledReason : undefined}');
  });

  it('EmptyState, ErrorState, OfflineBanner, Toast, and Skeleton exports exist', () => {
    expect(read('src/components/EmptyState.jsx')).toContain('export default function EmptyState');
    expect(read('src/components/ErrorState.jsx')).toContain('role="alert"');
    expect(read('src/components/OfflineBanner.jsx')).toContain('if (isOnline) return null');
    expect(read('src/components/Toast.jsx')).toContain('role="status"');
    const skel = read('src/components/Skeleton.jsx');
    expect(skel).toContain('export function SongSkeletonGrid');
    expect(skel).toContain('export function ArtistSkeletonGrid');
    expect(skel).toContain('export function TrackListSkeleton');
  });

  it('removes decorative Sparkles icon from PasswordField', () => {
    expect(read('src/components/PasswordField.jsx')).not.toContain('Sparkles');
    expect(read('src/components/PasswordField.jsx')).toContain('KeyRound');
  });
});

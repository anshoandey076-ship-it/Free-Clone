import { describe, it, expect, vi } from 'vitest';
import {
  toggleListItem,
  removeById,
  moveItem,
  replaceId,
  runOptimisticMutation,
  createPendingTracker,
} from '../src/lib/optimistic.js';

describe('list helpers', () => {
  it('toggles items at the front by default', () => {
    expect(toggleListItem(['a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
    expect(toggleListItem(['c', 'a', 'b'], 'c')).toEqual(['a', 'b']);
    expect(toggleListItem([], 'x', { prepend: false })).toEqual(['x']);
  });

  it('removes by id and moves items with bounds safety', () => {
    expect(removeById(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b'], 0, 9)).toEqual(['a', 'b']);
    expect(replaceId(['tmp-1', 'a'], 'tmp-1', 'real-1')).toEqual(['real-1', 'a']);
  });
});

describe('optimistic mutation lifecycle', () => {
  it('applies immediately and commits on success', async () => {
    const applyOptimistic = vi.fn();
    const persist = vi.fn().mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    const result = await runOptimisticMutation({ applyOptimistic, persist, onSuccess });
    expect(applyOptimistic).toHaveBeenCalledOnce();
    expect(persist).toHaveBeenCalledOnce();
    expect(onSuccess).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
  });

  it('rolls back and reports on failure', async () => {
    const rollback = vi.fn();
    const onError = vi.fn();
    const error = new Error('sync failed');
    const persist = vi.fn().mockRejectedValue(error);
    await expect(
      runOptimisticMutation({
        applyOptimistic: vi.fn(),
        persist,
        rollback,
        onError,
      })
    ).rejects.toThrow('sync failed');
    expect(rollback).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('does not report success for stale responses', async () => {
    const onSuccess = vi.fn();
    const result = await runOptimisticMutation({
      applyOptimistic: vi.fn(),
      persist: vi.fn().mockResolvedValue(undefined),
      onSuccess,
      isStale: () => true,
    });
    expect(result.stale).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('pending tracker', () => {
  it('tracks unique keys and clears state', () => {
    const tracker = createPendingTracker();
    tracker.add('like:a');
    tracker.add('like:a');
    tracker.add('pl:b');
    expect(tracker.size).toBe(2);
    expect(tracker.has('like:a')).toBe(true);
    tracker.remove('like:a');
    expect(tracker.has('like:a')).toBe(false);
    tracker.clear();
    expect(tracker.size).toBe(0);
  });
});
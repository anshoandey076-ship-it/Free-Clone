import { describe, it, expect } from 'vitest';
import { parsePaginationParams, paginateList } from '../server/musicApi.js';

describe('server pagination helpers', () => {
  it('parses and clamps limit and offset safely', () => {
    const defaults = parsePaginationParams(new URLSearchParams(''), 20, 50);
    expect(defaults).toEqual({ offset: 0, limit: 20, requested: false });

    const clamped = parsePaginationParams(
      new URLSearchParams('offset=-5&limit=999'),
      20,
      50
    );
    expect(clamped).toEqual({ offset: 0, limit: 50, requested: true });

    const valid = parsePaginationParams(
      new URLSearchParams('offset=10&limit=15'),
      20,
      50
    );
    expect(valid).toEqual({ offset: 10, limit: 15, requested: true });
  });

  it('slices lists and computes hasMore accurately', () => {
    const items = Array.from({ length: 25 }, (_, i) => i + 1);
    const page1 = paginateList(items, 0, 10);
    expect(page1).toEqual({
      items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      total: 25,
      offset: 0,
      limit: 10,
      hasMore: true,
    });

    const page3 = paginateList(items, 20, 10);
    expect(page3).toEqual({
      items: [21, 22, 23, 24, 25],
      total: 25,
      offset: 20,
      limit: 10,
      hasMore: false,
    });
  });
});

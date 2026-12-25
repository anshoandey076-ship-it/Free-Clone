import { describe, it, expect } from 'vitest';
import { toWebpThumb, getFallbackThumb } from '../src/lib/imageUrl.js';

describe('imageUrl WebP helpers', () => {
  it('upgrades googleusercontent URLs to WebP at requested size', () => {
    const url = 'https://lh3.googleusercontent.com/abc=w226-h226-l90-rj';
    expect(toWebpThumb(url, 96)).toBe(
      'https://lh3.googleusercontent.com/abc=w96-h96-l85-rw'
    );
  });

  it('upgrades YouTube hqdefault.jpg to WebP and keeps JPEG fallback', () => {
    expect(toWebpThumb('https://i.ytimg.com/vi/xyz123/hqdefault.jpg')).toBe(
      'https://i.ytimg.com/vi_webp/xyz123/hqdefault.webp'
    );
    expect(getFallbackThumb('xyz123')).toBe(
      'https://i.ytimg.com/vi/xyz123/hqdefault.jpg'
    );
  });

  it('leaves third-party podcast RSS covers untouched', () => {
    const rss = 'https://cdn.example.com/podcast/cover.png';
    expect(toWebpThumb(rss, 226)).toBe(rss);
  });
});

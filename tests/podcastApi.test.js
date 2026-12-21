import { describe, it, expect } from 'vitest';
import {
  isSafeFeedUrl,
  parseItunesDuration,
  decodeXmlEntities,
  parsePodcastRss,
} from '../server/podcastApi.js';

describe('server/podcastApi.js', () => {
  it('blocks private, loopback, and non-HTTP URLs (SSRF guard)', () => {
    expect(isSafeFeedUrl('https://feeds.acast.com/public/shows/test')).toBe(true);
    expect(isSafeFeedUrl('http://example.com/feed.xml')).toBe(true);
    expect(isSafeFeedUrl('http://localhost:3001/secret')).toBe(false);
    expect(isSafeFeedUrl('http://127.0.0.1/admin')).toBe(false);
    expect(isSafeFeedUrl('http://10.0.0.5/internal')).toBe(false);
    expect(isSafeFeedUrl('http://192.168.1.1/router')).toBe(false);
    expect(isSafeFeedUrl('http://172.16.0.1/meta')).toBe(false);
    expect(isSafeFeedUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafeFeedUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeFeedUrl('not-a-url')).toBe(false);
  });

  it('parses iTunes duration strings and numeric seconds', () => {
    expect(parseItunesDuration('3600')).toBe(3600);
    expect(parseItunesDuration('12:34')).toBe(754);
    expect(parseItunesDuration('1:02:03')).toBe(3723);
    expect(parseItunesDuration('')).toBe(0);
    expect(parseItunesDuration('bad')).toBe(0);
  });

  it('strips CDATA and HTML tags cleanly', () => {
    expect(decodeXmlEntities('<![CDATA[<p>Hello &amp; <b>world</b></p>]]>')).toBe(
      'Hello & world'
    );
  });

  it('parses RSS episodes and drops unsafe enclosure URLs', () => {
    const sampleXml = `
      <rss><channel>
        <title>Test Show</title>
        <itunes:author>Host Name</itunes:author>
        <item>
          <title><![CDATA[Episode One &amp; Intro]]></title>
          <guid>ep-001</guid>
          <pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate>
          <itunes:duration>15:20</itunes:duration>
          <description><![CDATA[<p>Deep dive into dark UI.</p>]]></description>
          <enclosure url="https://cdn.example.com/ep1.mp3" type="audio/mpeg" />
        </item>
        <item>
          <title>Unsafe Episode</title>
          <enclosure url="http://127.0.0.1:8080/internal.mp3" type="audio/mpeg" />
        </item>
      </channel></rss>
    `;

    const parsed = parsePodcastRss(sampleXml, {
      id: '12345',
      genre: 'Technology',
      cover: 'https://cdn.example.com/cover.jpg',
    });

    expect(parsed.show.title).toBe('Test Show');
    expect(parsed.episodes).toHaveLength(1);
    expect(parsed.episodes[0]).toMatchObject({
      type: 'episode',
      showId: '12345',
      title: 'Episode One & Intro',
      duration: 920,
      streamUrl: 'https://cdn.example.com/ep1.mp3',
      genre: 'Technology',
    });
  });
});

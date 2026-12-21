import React from 'react';
import { ArrowLeft, Keyboard, Mail, Phone, ShieldCheck, FileText } from 'lucide-react';

export function SupportView({ onBack }) {
  const shortcuts = [
    { keys: 'Space', action: 'Play / Pause current audio' },
    { keys: '/', action: 'Jump to search input' },
    { keys: 'M', action: 'Toggle mute' },
    { keys: 'J', action: 'Rewind 15 seconds' },
    { keys: 'L', action: 'Fast-forward 15 seconds' },
    { keys: 'Ctrl + ← / →', action: 'Previous / Next track' },
    { keys: '?', action: 'Open this Help & Shortcuts page' },
  ];

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-4xl space-y-8 animate-fade-in">
      <div className="space-y-2">
        <button type="button" onClick={onBack} className="btn-tertiary px-0 btn-lift btn-press btn-focus">
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h1 className="text-headline-display font-spotify-title text-white">
          Help &amp; keyboard shortcuts
        </h1>
        <p className="text-body-md text-[#B3B3B3]">
          Quick tips for navigating VibeStream, playing podcasts, and managing synced playlists.
        </p>
      </div>

      <section className="card space-y-3">
        <div className="flex items-center gap-2">
          <Keyboard className="w-5 h-5 text-[#1ED760]" />
          <h2 className="text-headline-md text-white">Playback shortcuts</h2>
        </div>
        <div className="divide-y divide-[#7C7C7C]/20">
          {shortcuts.map((s) => (
            <div key={s.keys} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="text-[#B3B3B3]">{s.action}</span>
              <kbd className="chip font-mono text-xs">{s.keys}</kbd>
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="text-headline-md text-white">Frequently asked questions</h2>
        <div className="space-y-4 text-body-sm text-[#B3B3B3]">
          <div>
            <h3 className="text-label-md font-label text-white mb-1">
              Do I need an account to listen?
            </h3>
            <p>
              No. Guest listening works immediately with playlists, liked songs, and saved podcast episodes stored locally in your browser. Sign in to sync across devices.
            </p>
          </div>
          <div>
            <h3 className="text-label-md font-label text-white mb-1">
              Why did a song fail to play?
            </h3>
            <p>
              Upstream audio sources occasionally throttle or expire links. Click Retry in the error banner or skip to the next track. Podcast episodes stream directly from their publishers&apos; public RSS feeds.
            </p>
          </div>
          <div>
            <h3 className="text-label-md font-label text-white mb-1">
              Need help or want to report an issue?
            </h3>
            <div className="flex flex-wrap items-center gap-4 mt-1">
              <a
                href="tel:+15550100"
                className="inline-flex items-center gap-1.5 text-[#1ED760] hover:underline"
                aria-label="Call support at +1 (555) 0100"
              >
                <Phone className="w-4 h-4" />
                <span>+1 (555) 0100</span>
              </a>
              <a
                href="mailto:support@vibestream.app"
                className="inline-flex items-center gap-1.5 text-[#1ED760] hover:underline"
                aria-label="Email support at support@vibestream.app"
              >
                <Mail className="w-4 h-4" />
                <span>support@vibestream.app</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function LegalView({ page = 'privacy', onBack, onSwitchPage }) {
  const isPrivacy = page !== 'terms';

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-4xl space-y-6 animate-fade-in">
      <div className="space-y-2">
        <button type="button" onClick={onBack} className="btn-tertiary px-0 btn-lift btn-press btn-focus">
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <div className="flex flex-wrap items-center gap-3">
          {isPrivacy ? (
            <ShieldCheck className="w-6 h-6 text-[#1ED760]" />
          ) : (
            <FileText className="w-6 h-6 text-[#1ED760]" />
          )}
          <h1 className="text-headline-display font-spotify-title text-white">
            {isPrivacy ? 'Privacy Policy' : 'Terms & Attribution'}
          </h1>
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => onSwitchPage('privacy')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
              isPrivacy ? 'bg-white text-[#000000]' : 'bg-[#242424] text-white'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onSwitchPage('terms')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
              !isPrivacy ? 'bg-white text-[#000000]' : 'bg-[#242424] text-white'
            }`}
          >
            Terms &amp; Attribution
          </button>
        </div>
      </div>

      <article className="card space-y-4 text-body-md text-[#B3B3B3] leading-relaxed">
        {isPrivacy ? (
          <>
            <p>
              VibeStream stores guest listening history, liked tracks, saved podcast episodes, playback progress, and custom playlists locally in your browser&apos;s <code className="text-white">localStorage</code>.
            </p>
            <p>
              When you choose to sign in with Supabase Auth, your liked songs and playlists are synced to a private database protected by PostgreSQL Row-Level Security (RLS) so only your authenticated account can read or modify them.
            </p>
            <p>
              We do not sell personal data or run third-party ad trackers. You can clear all local cache entries at any time from Account &amp; Settings.
            </p>
          </>
        ) : (
          <>
            <p>
              VibeStream is a music and podcast web player interface built on the <code className="text-white">Spotify Dark</code> design token specification. All album artwork, song metadata, and podcast RSS feeds remain the property of their respective creators and publishers.
            </p>
            <p>
              Podcast directory search and episode metadata are retrieved from public podcast RSS feeds via the Apple iTunes Search API. Lyrics, when shown, are sourced from LRCLIB.
            </p>
            <p>
              If you are a rights holder and need content removed or attributed differently, contact{' '}
              <a href="mailto:support@vibestream.app" className="text-[#1ED760] hover:underline">
                support@vibestream.app
              </a>
              .
            </p>
          </>
        )}
      </article>
    </div>
  );
}

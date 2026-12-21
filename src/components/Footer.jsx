import React from 'react';
import { AudioLines, Mail, Phone } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer({ onNavigate }) {
  const go = (view) => {
    if (onNavigate) onNavigate(view);
  };

  return (
    <footer className="bg-[#121212] border-t border-[#7C7C7C]/30 px-4 sm:px-6 lg:px-8 py-10 text-[#B3B3B3] text-sm">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pb-8 border-b border-[#7C7C7C]/20">
        {/* Brand */}
        <div className="space-y-3">
          <button
            type="button"
            className="flex items-center gap-2.5 text-left hover:opacity-90 transition-opacity cursor-pointer btn-lift btn-press btn-focus"
            onClick={() => go({ type: 'home' })}
            aria-label="Go to VibeStream home"
          >
            <div className="w-8 h-8 rounded-md bg-[#1ED760] flex items-center justify-center shrink-0">
              <AudioLines className="w-4 h-4 text-[#000000] stroke-[2.5]" />
            </div>
            <span className="text-base font-bold font-spotify-ui text-white">
              VibeStream
            </span>
          </button>
          <p className="text-xs text-[#B3B3B3] leading-relaxed">
            High-contrast music and podcast streaming built on the Spotify Dark design system.
          </p>
        </div>

        {/* Discover */}
        <div className="space-y-2.5">
          <h3 className="text-label-sm font-label text-white">Discover</h3>
          <ul className="space-y-2 text-xs">
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'home' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Home
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'search' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Search &amp; Browse
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'section', slug: 'trending-songs' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Trending Songs
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'section', slug: 'popular-podcasts' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Popular Podcasts
              </button>
            </li>
          </ul>
        </div>

        {/* Library */}
        <div className="space-y-2.5">
          <h3 className="text-label-sm font-label text-white">Your Library</h3>
          <ul className="space-y-2 text-xs">
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'library' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Playlists
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'liked' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Liked Songs
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'episodes' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Your Episodes
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'account' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Account &amp; Settings
              </button>
            </li>
          </ul>
        </div>

        {/* Support & Contact */}
        <div className="space-y-2.5">
          <h3 className="text-label-sm font-label text-white">Support &amp; Legal</h3>
          <ul className="space-y-2 text-xs">
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'support' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Help &amp; Shortcuts
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'legal', page: 'privacy' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Privacy Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => go({ type: 'legal', page: 'terms' })}
                className="hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                Terms &amp; Attribution
              </button>
            </li>
            <li>
              <a
                href="tel:+15550100"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                aria-label="Call support at +1 (555) 0100"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>+1 (555) 0100</span>
              </a>
            </li>
            <li>
              <a
                href="mailto:support@vibestream.app"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors break-all"
                aria-label="Email support at support@vibestream.app"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>support@vibestream.app</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-xs text-[#B3B3B3]">
          © {CURRENT_YEAR} VibeStream. All rights reserved.
        </p>
        <p className="text-xs text-[#B3B3B3]">
          Built for desktop and mobile listening.
        </p>
      </div>
    </footer>
  );
}

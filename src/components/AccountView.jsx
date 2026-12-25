import React from 'react';
import {
  ArrowLeft,
  Cloud,
  CloudOff,
  Keyboard,
  LogIn,
  LogOut,
  Shield,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import { ThemeSelector } from './ThemeProvider';
import HoldConfirm from './HoldConfirm';
import { useButtonFeedback } from '../lib/useButtonFeedback';

const SHORTCUTS = [
  { key: 'Space', desc: 'Play or pause current track / episode' },
  { key: '/', desc: 'Focus global search bar' },
  { key: 'M', desc: 'Mute or unmute audio' },
  { key: 'J / L', desc: 'Skip backward or forward 15 seconds' },
  { key: 'Ctrl + ← / →', desc: 'Previous or next track in queue' },
  { key: '?', desc: 'Open help & keyboard shortcuts' },
];

export default function AccountView({
  user,
  syncStatus,
  audioQuality,
  onAudioQualityChange,
  playbackRate,
  onPlaybackRateChange,
  onOpenAuth,
  onSignOut,
  onOpenEqualizer,
  onResetLocalCache,
  onBack,
}) {
  const signOutFeedback = useButtonFeedback(900);
  const displayUsername =
    user?.user_metadata?.username ||
    user?.user_metadata?.full_name ||
    (user?.email || '').replace(/@mymusic\.local$/i, '').split('@')[0] ||
    'Guest Listener';

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-4xl space-y-8 animate-fade-in">
      <div className="space-y-2">
        <button type="button" onClick={onBack} className="btn-tertiary px-0 btn-lift btn-press btn-focus">
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h1 className="text-headline-display font-spotify-title text-white">
          Account &amp; settings
        </h1>
        <p className="text-body-md text-[#B3B3B3]">
          Manage your profile, playback preferences, and accessibility options.
        </p>
      </div>

      {/* Profile Card */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-full bg-[#242424] border border-[#1ED760]/40 flex items-center justify-center shrink-0">
              {user ? (
                <span className="text-xl font-bold text-[#1ED760]">
                  {displayUsername.charAt(0).toUpperCase()}
                </span>
              ) : (
                <User className="w-6 h-6 text-[#B3B3B3]" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-headline-md font-spotify-ui text-white truncate">
                {displayUsername}
              </h2>
              <div className="flex items-center gap-2 text-body-sm text-[#B3B3B3] mt-0.5">
                {user ? (
                  <>
                    {syncStatus === 'error' ? (
                      <CloudOff className="w-3.5 h-3.5 text-[#FF4D4D]" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5 text-[#1ED760]" />
                    )}
                    <span>
                      {syncStatus === 'error'
                        ? 'Sync error — retry from banner'
                        : 'Cloud sync enabled'}
                    </span>
                  </>
                ) : (
                  <span>Local guest storage (sign in to sync across devices)</span>
                )}
              </div>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => signOutFeedback.run(() => onSignOut?.())}
              data-loading={signOutFeedback.isLoading || undefined}
              data-success={signOutFeedback.isSuccess || undefined}
              className="btn-secondary h-[40px] px-5 btn-lift btn-press btn-focus"
            >
              <LogOut className="w-4 h-4 text-[#FF4D4D]" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-primary h-[40px] px-6 btn-lift btn-press btn-focus"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </section>

      {/* Audio Preferences */}
      <section className="card space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-headline-md text-white">Audio preferences</h2>
            <p className="text-body-sm text-[#B3B3B3]">
              Tune streaming quality, podcast playback speed, and equalizer.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenEqualizer}
            className="btn-secondary h-[40px] px-4 btn-lift btn-press btn-focus"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#1ED760]" />
            <span>Equalizer</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#7C7C7C]/20">
          <div className="space-y-2">
            <label className="text-label-sm font-label text-white block">
              Streaming quality
            </label>
            <div className="flex flex-wrap gap-2">
              {['auto', 'high', 'saver'].map((q) => {
                const active = audioQuality === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onAudioQualityChange?.(q)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer toggle-squash ${
                      active
                        ? 'bg-[#1ED760] text-[#000000]'
                        : 'bg-[#242424] text-white hover:bg-[#242424]/80'
                    }`}
                  >
                    {q === 'auto' ? 'Auto' : q === 'high' ? 'High' : 'Data Saver'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-label-sm font-label text-white block">
              Default podcast speed
            </label>
            <div className="flex flex-wrap gap-2">
              {[1, 1.25, 1.5, 2].map((rate) => {
                const active = playbackRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onPlaybackRateChange?.(rate)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer toggle-squash ${
                      active
                        ? 'bg-[#1ED760] text-[#000000]'
                        : 'bg-[#242424] text-white hover:bg-[#242424]/80'
                    }`}
                  >
                    {rate}x
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Appearance & Accessibility */}
      <section className="card space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#1ED760]" />
          <h2 className="text-headline-md text-white">Display &amp; accessibility</h2>
        </div>
        <p className="text-body-sm text-[#B3B3B3]">
          Tuned for a calm dark canvas (#121212 background, #1ED760 accents). Enable High Contrast if you need stronger borders.
        </p>
        <div className="pt-1">
          <ThemeSelector />
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="card space-y-3">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-[#1ED760]" />
          <h2 className="text-headline-md text-white">Keyboard shortcuts</h2>
        </div>
        <div className="divide-y divide-[#7C7C7C]/20">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-[#B3B3B3]">{s.desc}</span>
              <kbd className="chip tabular-nums text-xs shrink-0">{s.key}</kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Storage Reset */}
      <section className="card border border-[#FF4D4D]/30 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-label-lg font-label text-white">Clear local cache</h2>
          <p className="text-body-sm text-[#B3B3B3]">
            Removes cached track metadata, search history, and recent playback history stored in this browser.
          </p>
        </div>
        <div className="w-full sm:w-52 shrink-0">
          <HoldConfirm
            onConfirm={onResetLocalCache}
            holdMs={800}
            ariaLabel="Hold to clear local cache"
            className="!border-[#FF4D4D]/60 !text-[#FF4D4D]"
          >
            <span className="inline-flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              <span>Hold to clear cache</span>
            </span>
          </HoldConfirm>
        </div>
      </section>
    </div>
  );
}

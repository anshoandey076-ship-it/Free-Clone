import React, { useState, useEffect } from 'react';
import { X, AtSign, Lock, Loader2, AlertCircle, Cloud } from 'lucide-react';
import { supabase } from '../lib/supabase';

const INTERNAL_EMAIL_DOMAIN = 'mymusic.local';
const USERNAME_REGEX = /^[a-z0-9_]+$/;

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.72z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28a7.17 7.17 0 0 1 0-4.56V6.61H1.27a12 12 0 0 0 0 10.78l4-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.11C6.22 6.87 8.87 4.76 12 4.76z"
      />
    </svg>
  );
}

// Flip to true once Google OAuth provider is enabled in Supabase Auth settings.
const SHOW_GOOGLE_SIGN_IN = false;

export default function AuthModal({ isOpen, onClose, initialMode = 'signin' }) {
  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleUsernameChange = (e) => {
    const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    setUsername(cleaned);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured. Check your .env file.');
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password) {
      setError('Please enter both your username and password.');
      return;
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setError('Username can only contain lowercase letters, numbers, and underscores.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const internalEmail = `${cleanUsername}@${INTERNAL_EMAIL_DOMAIN}`;

    setLoading(true);
    setError('');

    try {
      if (mode === 'signin') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });
        if (signInErr) {
          if (/email not confirmed/i.test(signInErr.message)) {
            throw new Error(
              'Instant login requires disabling "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.'
            );
          }
          if (/invalid login credentials/i.test(signInErr.message)) {
            throw new Error('Invalid username or password.');
          }
          throw signInErr;
        }
        setPassword('');
        onClose();
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: internalEmail,
          password,
          options: {
            data: { username: cleanUsername },
          },
        });
        if (signUpErr) {
          if (/already registered/i.test(signUpErr.message)) {
            throw new Error('That username is already taken. Try another one or sign in.');
          }
          throw signUpErr;
        }

        if (data?.session) {
          setPassword('');
          onClose();
          return;
        }

        // Fallback: immediately sign in after signup
        const { error: autoSignInErr } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });
        if (autoSignInErr) {
          if (/email not confirmed/i.test(autoSignInErr.message)) {
            throw new Error(
              'Account created, but instant login is blocked because "Confirm email" is still ON in Supabase. Turn off Confirm email in Supabase Dashboard → Authentication → Providers → Email.'
            );
          }
          throw autoSignInErr;
        }
        setPassword('');
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setGoogleLoading(true);
    setError('');
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(
        err.message ||
          'Google sign-in failed. Make sure Google provider is enabled in Supabase Auth settings.'
      );
      setGoogleLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1C1C1C] border border-[#7C7C7C]/30 rounded-md p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1ED760] bg-[#242424] px-2.5 py-1 rounded-full mb-2">
              <Cloud className="w-3 h-3" />
              <span>Free Cloud Sync</span>
            </div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-white">
              {mode === 'signin' ? 'Sign in to VibeStream' : 'Create a free account'}
            </h2>
            <p className="text-xs text-[#B3B3B3] mt-1">
              Sync liked songs and playlists across PC & mobile. Guests keep local storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer shrink-0 btn-lift btn-press btn-focus"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-[#121212] p-1 rounded-full mb-5 border border-white/5">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-colors cursor-pointer btn-lift btn-press btn-focus ${
              mode === 'signin'
                ? 'bg-[#282828] text-white'
                : 'text-[#B3B3B3] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-colors cursor-pointer btn-lift btn-press btn-focus ${
              mode === 'signup'
                ? 'bg-[#282828] text-white'
                : 'text-[#B3B3B3] hover:text-white'
            }`}
          >
            Sign Up
          </button>
        </div>

        {SHOW_GOOGLE_SIGN_IN && (
          <>
            {/* Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || loading}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-full bg-white hover:bg-neutral-100 disabled:opacity-60 text-black text-sm font-semibold transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-black" />
              ) : (
                <GoogleIcon />
              )}
              <span>Continue with Google</span>
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 my-4">
              <div className="h-px bg-white/10 flex-1" />
              <span className="text-xs text-[#B3B3B3]">
                or email
              </span>
              <div className="h-px bg-white/10 flex-1" />
            </div>
          </>
        )}

        {/* Alerts */}
        {error && (
          <div className="mb-4 rounded-md bg-[#242424] border border-[#FF4D4D] p-3 flex items-start gap-2 text-xs text-white">
            <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* Username & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="auth-username"
              className="block text-xs font-semibold text-[#B3B3B3] mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <AtSign className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                maxLength={30}
                pattern="[a-z0-9_]+"
                value={username}
                onChange={handleUsernameChange}
                placeholder="your_username"
                className="w-full bg-[#121212] border border-white/10 focus:border-[#1ED760] rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-[#666] outline-none"
              />
            </div>
            <p className="text-[11px] text-[#888] mt-1">
              Lowercase letters, numbers, and underscores only.
            </p>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#B3B3B3] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type="password"
                autoComplete={
                  mode === 'signin' ? 'current-password' : 'new-password'
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'signin' ? 'Enter password' : 'At least 6 characters'
                }
                className="w-full bg-[#121212] border border-white/10 focus:border-[#1ED760] rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-[#666] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-2.5 rounded-full bg-[#1ED760] hover:bg-[#1ED760] disabled:opacity-60 text-black font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer mt-2 btn-lift btn-press btn-focus"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'signin' ? 'Sign In' : 'Create Free Account'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}





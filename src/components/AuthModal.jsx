import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Headphones,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Volume2,
  VolumeX,
  Mail,
  User,
  Lock,
  Eye,
  EyeOff,
  Check,
  WifiOff,
  ChevronRight,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  OTP_RESEND_COOLDOWN,
  OTP_LENGTH,
  PASSWORD_MIN_LENGTH,
  analyzePassword,
  isCompleteOtp,
  mapAuthError,
  normalizeEmail,
  normalizeOtp,
  validateCredentials,
  maskEmail,
} from '../lib/auth';
import OtpInput from './OtpInput';
import { createAudioFeedback } from '../lib/audioFeedback';

const INTERNAL_EMAIL_DOMAIN = 'mymusic.local';
const FORM_ID = 'stitch-auth';

function BrandBadge() {
  return (
    <div
      aria-hidden="true"
      className="w-14 h-14 rounded-2xl bg-[#1F1F1F] border border-[#262626] flex items-center justify-center text-[#1DB954] shadow-sm"
    >
      <Headphones className="w-7 h-7" />
    </div>
  );
}

function SlideToVerify({ label, disabled, disabledReason, loading, success, onComplete }) {
  const trackRef = useRef(null);
  const [dragPct, setDragPct] = useState(0);
  const draggingRef = useRef(false);

  const updateDrag = (clientX) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.width - 44);
    const offset = Math.min(Math.max(0, clientX - rect.left - 22), maxTravel);
    const pct = Math.round((offset / maxTravel) * 100);
    setDragPct(pct);
    return pct;
  };

  const handlePointerDown = (e) => {
    if (disabled || loading || success) return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    updateDrag(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    const pct = updateDrag(e.clientX);
    if (pct >= 88) {
      draggingRef.current = false;
      setDragPct(100);
      onComplete?.();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragPct(0);
  };

  const effectivePct = success || loading ? 100 : dragPct;

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      title={disabled ? disabledReason : `${label} (drag right or press Enter)`}
      onKeyDown={(e) => {
        if (!disabled && !loading && !success && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setDragPct(100);
          onComplete?.();
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-12 rounded-full border overflow-hidden select-none flex items-center justify-center transition-colors ${
        disabled
          ? 'bg-[#1F1F1F] border-[#262626] opacity-55 cursor-not-allowed'
          : success
            ? 'bg-[#1DB954] border-[#1DB954] text-[#0E0E0E] cursor-default'
            : 'bg-[#1F1F1F] border-[#3E3E3E] hover:border-[#1DB954]/60 cursor-grab active:cursor-grabbing'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-[#1DB954]/20 transition-[width] duration-75"
        style={{ width: `${effectivePct}%` }}
      />
      <div
        aria-hidden="true"
        className={`absolute top-1 left-1 w-10 h-10 rounded-full flex items-center justify-center transition-[left,background-color] duration-100 ${
          success ? 'bg-[#0E0E0E] text-[#1DB954]' : 'bg-[#1DB954] text-[#0E0E0E] shadow-md'
        }`}
        style={{ left: `calc(${effectivePct * 0.01} * (100% - 48px) + 4px)` }}
      >
        {success ? <Check className="w-4 h-4 stroke-[3]" /> : <ChevronRight className="w-4 h-4 stroke-[2.5]" />}
      </div>
      <span className={`relative z-[1] text-xs font-semibold tracking-wide ${success ? 'text-[#0E0E0E]' : 'text-[#B3B3B3]'}`}>
        {success ? 'Verified!' : loading ? 'Verifying…' : label}
      </span>
    </div>
  );
}

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'signin',
  onAuthenticated,
  asPage = false,
}) {
  const [entry, setEntry] = useState('email'); // 'email' | 'demo'
  const [mode, setMode] = useState(initialMode === 'signup' ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [attempted, setAttempted] = useState(false);

  const [screen, setScreen] = useState('form'); // 'form' | 'otp'
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('signin');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpStatus, setOtpStatus] = useState('idle');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const [passwordVisible, setPasswordVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState('');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const feedback = useMemo(() => createAudioFeedback(), []);
  const dialogRef = useRef(null);
  const emailRef = useRef(null);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const openerRef = useRef(null);
  const successRef = useRef(false);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    successRef.current = false;
    setEntry('email');
    setMode(initialMode === 'signup' ? 'signup' : 'signin');
    setEmail('');
    setUsername('');
    setPassword('');
    setError('');
    setSuccessMsg('');
    setFieldErrors({});
    setAttempted(false);
    setScreen('form');
    setOtpEmail('');
    setOtpPurpose('signin');
    setOtpCode('');
    setOtpError('');
    setOtpStatus('idle');
    setOtpSubmitting(false);
    setCooldown(0);
    setAttempts(0);
    setLoading(false);
    setGoogleLoading(false);
    setPasswordVisible(false);
    openerRef.current = document.activeElement;

    const frame = window.requestAnimationFrame(() => {
      emailRef.current?.focus?.();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      feedback.dispose();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [feedback]);

  useEffect(() => {
    if (!isOpen || cooldown <= 0) return undefined;
    const timer = window.setTimeout(
      () => setCooldown((value) => Math.max(0, value - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [cooldown, isOpen]);

  useEffect(() => {
    if (!isOpen || successRef.current) return undefined;
    return () => {
      const opener = openerRef.current;
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
    };
  }, [isOpen]);

  const emailValid =
    entry === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));

  const passwordAnalysis = useMemo(() => analyzePassword(password), [password]);
  const usernameValid = entry === 'demo' && /^[a-z0-9_]{3,30}$/.test(username);

  const startCooldown = () => setCooldown(OTP_RESEND_COOLDOWN);

  const requestCode = useCallback(
    async (targetEmail, purpose) => {
      if (!supabase || !targetEmail) {
        setError('Enter a valid email address first.');
        return false;
      }
      setOtpSubmitting(true);
      setOtpError('');
      setOtpStatus('idle');
      try {
        const { error: reqErr } = await supabase.auth.signInWithOtp({
          email: targetEmail,
          options: {
            emailRedirectTo: window.location.origin,
            shouldCreateUser: purpose === 'signin',
          },
        });
        if (reqErr) throw reqErr;
        setOtpEmail(targetEmail);
        setOtpPurpose(purpose);
        setOtpCode('');
        setOtpStatus('idle');
        setAttempts(0);
        setSuccessMsg('Verification code sent to your email.');
        showToast('Verification code sent');
        setScreen('otp');
        startCooldown();
        feedback.play('otp');
        return true;
      } catch (err) {
        setError(
          mapAuthError(err, { action: 'resend', entry: 'email', mode: 'signin' })
        );
        return false;
      } finally {
        setOtpSubmitting(false);
      }
    },
    [feedback, showToast]
  );

  const verifyOtp = useCallback(
    async (overrideCode) => {
      if (!supabase || otpSubmitting) return;
      const code = normalizeOtp(overrideCode ?? otpCode);
      if (code.length !== OTP_LENGTH) {
        setOtpError('Enter the 6-digit code.');
        return;
      }
      setOtpSubmitting(true);
      setOtpStatus('checking');
      setOtpError('');
      feedback.play('otp');
      try {
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: otpEmail,
          token: code,
          type: 'email',
        });
        if (verifyErr) throw verifyErr;
        setOtpStatus('success');
        setOtpCode(code);
        feedback.play('success');
        successRef.current = true;
        onAuthenticated?.();
        onClose();
      } catch (err) {
        setOtpStatus('error');
        setOtpError(
          mapAuthError(err, { action: 'code', entry: 'email', mode: 'signin' })
        );
        setAttempts((value) => value + 1);
        feedback.play('error');
      } finally {
        setOtpSubmitting(false);
        setOtpStatus((value) => (value === 'checking' ? 'idle' : value));
      }
    },
    [otpCode, otpEmail, otpSubmitting, feedback, onAuthenticated, onClose]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Check your environment variables.');
      return;
    }
    setAttempted(true);
    setError('');
    setSuccessMsg('');

    // Email Sign In uses passwordless OTP code flow matching the Stitch design
    if (entry === 'email' && mode === 'signin') {
      const target = normalizeEmail(email);
      if (!target || !emailValid) {
        setFieldErrors({ email: 'Enter a valid email address to continue.' });
        emailRef.current?.focus?.();
        return;
      }
      setFieldErrors({});
      setLoading(true);
      feedback.play('focus');
      try {
        await requestCode(target, 'signin');
      } finally {
        setLoading(false);
      }
      return;
    }

    const result = validateCredentials({
      mode,
      entry,
      email,
      username,
      password,
    });
    if (Object.keys(result.errors).length > 0) {
      setFieldErrors(result.errors);
      const first = Object.keys(result.errors).find((k) => result.errors[k]);
      if (first === 'email') emailRef.current?.focus?.();
      else if (first === 'username') usernameRef.current?.focus?.();
      else passwordRef.current?.focus?.();
      return;
    }

    setFieldErrors({});
    setLoading(true);
    feedback.play('focus');

    try {
      if (entry === 'demo') {
        const internalEmail = `${result.values.username}@${INTERNAL_EMAIL_DOMAIN}`;
        if (mode === 'signup') {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email: internalEmail,
            password: result.values.password,
            options: {
              data: { username: result.values.username },
            },
          });
          if (signUpError) throw signUpError;
          if (data?.session) {
            setSuccessMsg('Account created. Opening your VibeStream library.');
            showToast('Account created');
            feedback.play('success');
            successRef.current = true;
            onAuthenticated?.();
            onClose();
            return;
          }
          setError('Email confirmation is enabled on this project. Please sign up with your email address instead.');
          return;
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password: result.values.password,
        });
        if (signInError) throw signInError;
        setSuccessMsg('Signed in. Opening your VibeStream library.');
        showToast('Signed in to VibeStream');
        feedback.play('success');
        successRef.current = true;
        onAuthenticated?.();
        onClose();
        return;
      }

      // Sign up with email + password
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: result.values.email,
        password: result.values.password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (signUpError) throw signUpError;
      if (data?.session) {
        setSuccessMsg('Account created. Opening VibeStream.');
        feedback.play('success');
        successRef.current = true;
        onAuthenticated?.();
        onClose();
        return;
      }
      await requestCode(result.values.email, 'signup');
    } catch (err) {
      setError(mapAuthError(err, { mode, entry, action: 'submit' }));
      feedback.play('error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (!supabase) {
      setError('Supabase is not configured. Check your environment variables.');
      return;
    }
    setGoogleLoading(true);
    setError('');
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setGoogleLoading(false);
      setError(mapAuthError(err, { action: 'google' }));
      feedback.play('error');
    }
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setPassword('');
    setError('');
    setSuccessMsg('');
    setFieldErrors({});
    setAttempted(false);
    feedback.play('toggle');
  };

  const switchEntry = (nextEntry) => {
    if (nextEntry === entry) return;
    setEntry(nextEntry);
    setPassword('');
    setError('');
    setSuccessMsg('');
    setFieldErrors({});
    setAttempted(false);
    feedback.play('toggle');
  };

  const editEmail = () => {
    setScreen('form');
    setOtpCode('');
    setOtpError('');
    setOtpStatus('idle');
    setOtpSubmitting(false);
    setCooldown(0);
    setSuccessMsg('');
    window.requestAnimationFrame(() => emailRef.current?.focus?.());
  };

  const resend = async () => {
    if (cooldown > 0 || otpSubmitting) return;
    await requestCode(otpEmail, otpPurpose);
  };

  const disabledReason = useMemo(() => {
    if (!isSupabaseConfigured || !supabase) return 'Supabase is not configured';
    if (entry === 'demo') {
      if (!username) return 'Enter your username and password to sign in.';
      if (!usernameValid) return 'Username needs 3–30 lowercase letters, numbers, or _';
      if (!password) return 'Enter your password to sign in.';
      return '';
    }
    if (!email.trim()) return 'Enter your email to receive a sign-in code.';
    if (!emailValid) return 'Enter a valid email address.';
    if (mode === 'signup') {
      if (!password) return 'Create a password to continue.';
      if (password.length < PASSWORD_MIN_LENGTH) {
        return `Password needs ${PASSWORD_MIN_LENGTH - password.length} more character${
          PASSWORD_MIN_LENGTH - password.length === 1 ? '' : 's'
        }`;
      }
      if (passwordAnalysis.isCommon) return 'Choose a less common password.';
    }
    return '';
  }, [entry, email, emailValid, username, usernameValid, password, mode, passwordAnalysis]);

  if (!isOpen) return null;

  const isEmail = entry === 'email';
  const showPasswordField = entry === 'demo' || mode === 'signup';
  const emailInvalid = attempted && Boolean(fieldErrors.email);
  const usernameInvalid = attempted && Boolean(fieldErrors.username);
  const passwordInvalid = attempted && Boolean(fieldErrors.password);

  const authCardContent = (
    <div ref={dialogRef} className="w-full max-w-[420px] mx-auto flex flex-col gap-6 anim-enter-left">
      {/* Top Utility Bar */}
      <div className="flex items-center justify-between gap-2">
        {asPage ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B3B3B3] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#1F1F1F] border border-[#262626] flex items-center justify-center text-[#1DB954]">
              <Headphones className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-white">VibeStream</span>
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              feedback.setMuted(next);
              setMuted(next);
              feedback.play(next ? 'toggle' : 'focus');
            }}
            title={muted ? 'Unmute UI sound effects' : 'Mute UI sound effects'}
            aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
            aria-pressed={muted}
            className="w-9 h-9 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#282828] flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {!asPage && (
            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close sign in dialog"
              className="w-9 h-9 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#282828] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#1F1F1F] border border-[#3E3E3E] text-[#B3B3B3] text-xs"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You are offline. Cached credentials remain visible until connection returns.</span>
        </div>
      )}

      {screen === 'form' && (
        <>
          {/* Segmented Top Tab Switcher (Sign In / Sign Up) */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="relative grid grid-cols-2 p-1 rounded-full bg-[#1F1F1F] border border-[#262626]"
          >
            <div
              aria-hidden="true"
              className="tab-pill-spring absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#1DB954]"
              style={{ transform: mode === 'signup' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`relative z-10 min-h-[40px] rounded-full text-sm font-semibold flex items-center justify-center transition-colors ${
                mode === 'signin' ? 'text-[#0E0E0E]' : 'text-[#B3B3B3] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`relative z-10 min-h-[40px] rounded-full text-sm font-semibold flex items-center justify-center transition-colors ${
                mode === 'signup' ? 'text-[#0E0E0E]' : 'text-[#B3B3B3] hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Brand Badge + Title */}
          <div className="flex flex-col items-center text-center gap-3 anim-stagger-1">
            <BrandBadge />
            <div className="flex flex-col gap-1">
              <h1
                id={`${FORM_ID}-title`}
                className="text-2xl sm:text-[32px] font-bold tracking-tight text-white leading-tight"
              >
                {mode === 'signin' ? 'Welcome back' : 'Create account'}
              </h1>
              <p className="text-sm text-[#B3B3B3]">
                {mode === 'signin'
                  ? 'Sign in to sync your playlists and liked songs.'
                  : 'Join VibeStream to sync your library across devices.'}
              </p>
            </div>
          </div>

          {/* Screen-Level Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 px-4 py-3 rounded-xl bg-[#2A1515] border border-[#FF4D4D] text-[#FF8080]"
            >
              <AlertCircle className="w-5 h-5 text-[#FF4D4D] shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5 text-xs">
                <span className="font-semibold">We couldn&apos;t complete that</span>
                <span className="break-words">{error}</span>
              </div>
            </div>
          )}

          {/* Screen-Level Success Banner */}
          {successMsg && !error && (
            <div
              role="status"
              className="anim-mode-right flex items-center gap-3 px-4 py-3 rounded-xl bg-[#122619] border border-[#1DB954] text-[#53E076] text-xs"
            >
              <CheckCircle2 className="w-5 h-5 text-[#1DB954] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Continue with Google Button */}
          <button
            type="button"
            disabled={!supabase || loading || googleLoading}
            onClick={handleGoogle}
            className="anim-stagger-2 min-h-[48px] w-full px-6 py-3 rounded-full bg-[#1F1F1F] text-white border border-[#3E3E3E] font-semibold text-sm inline-flex items-center justify-center gap-3 transition-colors hover:bg-[#282828] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {googleLoading ? (
              <span className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.27a12 12 0 0 0 0 10.8l4.01-3.1z" />
                <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
              </svg>
            )}
            <span>{googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}</span>
          </button>

          {/* Horizontal OR Divider */}
          <div className="flex items-center gap-4 anim-stagger-2" aria-hidden="true">
            <div className="h-px flex-1 bg-[#262626]" />
            <span className="text-xs font-medium text-[#8A8A8A]">OR</span>
            <div className="h-px flex-1 bg-[#262626]" />
          </div>

          {/* Auth Form */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 anim-stagger-3">
            {/* Method Switcher (Email vs Username) — Available for Sign In & Sign Up */}
            <div
              role="radiogroup"
              aria-label={mode === 'signup' ? 'Sign up method' : 'Sign in method'}
              className="relative grid grid-cols-2 p-1 rounded-full bg-[#1F1F1F] border border-[#262626]"
            >
              <div
                aria-hidden="true"
                className="tab-pill-spring absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#282828] border border-[#3E3E3E]"
                style={{ transform: isEmail ? 'translateX(0%)' : 'translateX(100%)' }}
              />
              <button
                type="button"
                role="radio"
                aria-checked={isEmail}
                onClick={() => switchEntry('email')}
                className={`relative z-10 min-h-[38px] rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  isEmail ? 'text-white' : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <Mail className={`w-4 h-4 ${isEmail ? 'text-[#1DB954]' : ''}`} />
                <span>Email</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isEmail}
                onClick={() => switchEntry('demo')}
                className={`relative z-10 min-h-[38px] rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  !isEmail ? 'text-white' : 'text-[#B3B3B3] hover:text-white'
                }`}
              >
                <User className={`w-4 h-4 ${!isEmail ? 'text-[#1DB954]' : ''}`} />
                <span>Username</span>
              </button>
            </div>

            {/* Sliding Credential Panel */}
            <div
              key={`${entry}-${mode}`}
              className={`flex flex-col gap-4 ${isEmail ? 'anim-mode-left' : 'anim-mode-right'}`}
            >
              {isEmail ? (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#B3B3B3]">Email address</span>
                  <div className="relative flex items-center group">
                    <Mail className="w-5 h-5 text-[#B3B3B3] group-focus-within:text-[#1DB954] transition-colors absolute left-3.5 pointer-events-none" />
                    <input
                      id={`${FORM_ID}-email`}
                      ref={emailRef}
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setFieldErrors((p) => (p.email ? { ...p, email: '' } : p));
                      }}
                      disabled={loading || googleLoading}
                      placeholder="you@example.com"
                      aria-invalid={emailInvalid ? 'true' : undefined}
                      className={`min-h-[48px] w-full rounded-xl bg-[#1F1F1F] border pl-11 pr-11 py-3 text-sm text-white placeholder:text-[#8A8A8A] outline-none transition-colors ${
                        emailInvalid
                          ? 'border-[#FF4D4D] focus:border-[#FF4D4D]'
                          : 'border-[#262626] focus:border-[#1DB954] focus:ring-1 focus:ring-[#1DB954]'
                      }`}
                    />
                    {emailValid && !emailInvalid && (
                      <span
                        className="w-6 h-6 rounded-full bg-[#122619] border border-[#1DB954] text-[#1DB954] flex items-center justify-center absolute right-3 pointer-events-none anim-pop anim-tick"
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="none">
                          <path
                            className="tick-path"
                            d="M4.5 10.5L8.2 14.2L15.5 6.5"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    )}
                  </div>
                  {emailInvalid && (
                    <span role="alert" className="text-xs text-[#FF4D4D]">
                      {fieldErrors.email}
                    </span>
                  )}
                </label>
              ) : (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#B3B3B3]">Username</span>
                  <div className="relative flex items-center group">
                    <User className="w-5 h-5 text-[#B3B3B3] group-focus-within:text-[#1DB954] transition-colors absolute left-3.5 pointer-events-none" />
                    <input
                      id={`${FORM_ID}-username`}
                      ref={usernameRef}
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={username}
                      maxLength={30}
                      onChange={(e) => {
                        setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                        setFieldErrors((p) => (p.username ? { ...p, username: '' } : p));
                      }}
                      disabled={loading || googleLoading}
                      placeholder="Enter your username"
                      aria-invalid={usernameInvalid ? 'true' : undefined}
                      className={`min-h-[48px] w-full rounded-xl bg-[#1F1F1F] border pl-11 pr-4 py-3 text-sm text-white placeholder:text-[#8A8A8A] outline-none transition-colors ${
                        usernameInvalid
                          ? 'border-[#FF4D4D] focus:border-[#FF4D4D]'
                          : 'border-[#262626] focus:border-[#1DB954] focus:ring-1 focus:ring-[#1DB954]'
                      }`}
                    />
                  </div>
                  {usernameInvalid && (
                    <span role="alert" className="text-xs text-[#FF4D4D]">
                      {fieldErrors.username}
                    </span>
                  )}
                </label>
              )}

              {showPasswordField && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#B3B3B3]">Password</span>
                  <div className="relative flex items-center group">
                    <Lock className="w-5 h-5 text-[#B3B3B3] group-focus-within:text-[#1DB954] transition-colors absolute left-3.5 pointer-events-none" />
                    <input
                      id={`${FORM_ID}-password`}
                      ref={passwordRef}
                      type={passwordVisible ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFieldErrors((p) => (p.password ? { ...p, password: '' } : p));
                      }}
                      disabled={loading || googleLoading}
                      placeholder={mode === 'signup' ? '12+ characters' : 'Enter your password'}
                      aria-invalid={passwordInvalid ? 'true' : undefined}
                      className={`min-h-[48px] w-full rounded-xl bg-[#1F1F1F] border pl-11 pr-12 py-3 text-sm text-white placeholder:text-[#8A8A8A] outline-none transition-colors ${
                        passwordInvalid
                          ? 'border-[#FF4D4D] focus:border-[#FF4D4D]'
                          : 'border-[#262626] focus:border-[#1DB954] focus:ring-1 focus:ring-[#1DB954]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPasswordVisible((v) => !v);
                        feedback.play('toggle');
                      }}
                      aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                      className="w-9 h-9 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#282828] absolute right-1.5 inline-flex items-center justify-center transition-colors"
                    >
                      {passwordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordInvalid && (
                    <span role="alert" className="text-xs text-[#FF4D4D]">
                      {fieldErrors.password}
                    </span>
                  )}
                </label>
              )}
            </div>

            {/* Remember Me Toggle + Forgot Password Link */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[36px]">
                <button
                  type="button"
                  role="switch"
                  aria-checked={rememberMe}
                  onClick={() => setRememberMe((v) => !v)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    rememberMe
                      ? 'bg-[#1DB954]'
                      : 'bg-[#1F1F1F] border border-[#3E3E3E]'
                  }`}
                >
                  <span
                    className={`toggle-knob block w-4 h-4 rounded-full ${
                      rememberMe
                        ? 'bg-[#0E0E0E] translate-x-6'
                        : 'bg-[#B3B3B3] translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs text-[#B3B3B3]">Remember me</span>
              </label>

              {entry === 'demo' && mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => showToast('Contact support to reset a username password.')}
                  className="text-xs font-medium text-[#B3B3B3] hover:text-white transition-colors"
                >
                  Forgot password?
                </button>
              )}
            </div>

            {/* Primary Pill Submit Button */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="submit"
                disabled={loading || googleLoading || !isSupabaseConfigured}
                className="min-h-[48px] w-full px-6 py-3 rounded-full bg-[#1DB954] text-[#0E0E0E] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all hover:bg-[#1ED760] hover:-translate-y-0.5 active:bg-[#14833B] active:text-white active:scale-[0.98] disabled:bg-[#1F1F1F] disabled:text-[#8A8A8A] disabled:border disabled:border-[#262626] disabled:hover:translate-y-0 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="w-28 h-1.5 rounded-full bg-[#0E0E0E]/25 overflow-hidden relative block" aria-hidden="true">
                    <span className="btn-progress-bar absolute inset-y-0 left-0 w-1/2 rounded-full bg-[#0E0E0E]" />
                  </span>
                ) : (
                  <span>
                    {entry === 'demo'
                      ? mode === 'signup'
                        ? 'Create Account'
                        : 'Sign In'
                      : mode === 'signup'
                        ? 'Create Free Account'
                        : 'Send sign in code'}
                  </span>
                )}
              </button>
              {!isSupabaseConfigured && (
                <span className="text-xs text-[#FF8080] text-center">{disabledReason}</span>
              )}
            </div>
          </form>

          {/* Footer Actions */}
          <div className="flex flex-col items-center gap-4 pt-4 border-t border-[#262626]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] w-full px-6 py-3 rounded-full bg-[#1F1F1F] border border-[#1DB954]/50 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors hover:bg-[#282828] hover:border-[#1DB954] active:scale-[0.98]"
            >
              <Headphones className="w-4 h-4 text-[#1DB954]" />
              <span>Continue as guest</span>
            </button>
            <p className="text-xs text-[#B3B3B3] flex flex-wrap items-center justify-center gap-1">
              <span>{mode === 'signin' ? 'New to VibeStream?' : 'Already have an account?'}</span>
              <button
                type="button"
                onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                className="text-white font-semibold hover:text-[#1DB954] transition-colors px-1"
              >
                {mode === 'signin' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </div>
        </>
      )}

      {screen === 'otp' && (
        <div className="flex flex-col gap-5 anim-mode-right">
          <div className="flex flex-col items-center text-center gap-3">
            <BrandBadge />
            <h1 className="text-2xl font-bold text-white">Enter your code</h1>
            <p className="text-sm text-[#B3B3B3]">
              We sent a 6-digit code to <span className="text-white font-medium">{maskEmail(otpEmail)}</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={editEmail}
            className="inline-flex items-center gap-1.5 text-xs text-[#B3B3B3] hover:text-white self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Edit email
          </button>

          {otpError && (
            <div role="alert" className="rounded-xl bg-[#2A1515] border border-[#FF4D4D] p-3 flex items-start gap-2.5 text-xs text-[#FF8080]">
              <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
              <span className="break-words">{otpError}</span>
            </div>
          )}

          <div>
            <OtpInput
              id={`${FORM_ID}-otp`}
              value={otpCode}
              onChange={(value) => {
                setOtpCode(value);
                if (otpError) setOtpError('');
                if (otpStatus === 'error') setOtpStatus('idle');
              }}
              onSubmit={verifyOtp}
              submitting={otpSubmitting}
              error={otpError}
              status={otpStatus}
              autoFocus
              describedBy={`${FORM_ID}-otp-help`}
            />
            <p id={`${FORM_ID}-otp-help`} className="mt-2 text-xs text-[#8A8A8A]">
              Enter the 6-digit code. It auto-submits when complete.
            </p>
          </div>

          <div className="flex items-center justify-between text-xs text-[#B3B3B3]">
            <span>
              Attempts left: {Math.max(0, 5 - attempts)}
              {cooldown > 0 ? ` · New code in ${cooldown}s` : ''}
            </span>
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0 || otpSubmitting}
              className="font-semibold text-[#1DB954] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>

          <SlideToVerify
            label={otpStatus === 'success' ? 'Verified' : 'Slide to verify & sign in'}
            disabled={!isCompleteOtp(otpCode)}
            disabledReason={`Enter ${Math.max(0, 6 - otpCode.length)} more digit${6 - otpCode.length === 1 ? '' : 's'} to verify`}
            loading={otpSubmitting}
            success={otpStatus === 'success'}
            onComplete={() => verifyOtp()}
          />
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 right-6 sm:left-auto z-50 inline-flex items-center justify-center sm:justify-start gap-2.5 px-4 py-3 rounded-full bg-[#1F1F1F] border border-[#3E3E3E] text-white text-xs shadow-xl"
        >
          <CheckCircle2 className="w-4 h-4 text-[#1DB954]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );

  if (asPage) {
    return (
      <div className="min-h-[100dvh] w-full grid grid-cols-1 lg:grid-cols-12 bg-[#121212] text-white">
        {/* Left Brand Canvas (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-6 flex-col justify-between bg-[#121212] border-r border-[#262626] p-12 overflow-hidden">
          <div className="flex items-center gap-3 anim-stagger-1">
            <span className="w-12 h-12 rounded-full bg-[#181818] border border-[#262626] flex items-center justify-center text-[#1DB954]">
              <Headphones className="w-6 h-6" />
            </span>
            <span className="text-base font-semibold tracking-tight text-white">VibeStream</span>
          </div>

          <div className="flex flex-col gap-6 my-auto anim-stagger-2">
            <div className="flex items-end gap-1.5 h-6" aria-hidden="true">
              <span className="eq-bar w-1 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-2 w-1 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-3 w-1 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-4 w-1 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-5 w-1 h-full rounded-full bg-[#1DB954]" />
            </div>
            <h2 className="text-6xl font-extrabold tracking-tight text-white select-none">
              VibeStream
            </h2>
            <p className="text-base text-[#B3B3B3] max-w-md leading-relaxed">
              Music, albums, and podcasts in one calm listening space. Pick up your queue across web and desktop.
            </p>
          </div>
          <div />
        </aside>

        {/* Right Elevated Auth Surface */}
        <main className="lg:col-span-6 bg-[#181818] flex flex-col justify-between min-h-[100dvh] p-6 sm:p-8 xl:p-12 overflow-y-auto">
          {/* Mobile Brand Header */}
          <header className="lg:hidden flex items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-[#1F1F1F] border border-[#262626] flex items-center justify-center text-[#1DB954]">
                <Headphones className="w-5 h-5" />
              </span>
              <span className="text-base font-semibold text-white">VibeStream</span>
            </div>
            <div className="flex items-end gap-1 h-4" aria-hidden="true">
              <span className="eq-bar w-0.5 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-2 w-0.5 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-3 w-0.5 h-full rounded-full bg-[#1DB954]" />
              <span className="eq-bar eq-bar-4 w-0.5 h-full rounded-full bg-[#1DB954]" />
            </div>
          </header>

          <div className="my-auto">{authCardContent}</div>
          <div />
        </main>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${FORM_ID}-title`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-3xl bg-[#181818] border border-[#262626] p-6 sm:p-8 max-h-[calc(100dvh-32px)] overflow-y-auto shadow-2xl"
      >
        {authCardContent}
      </div>
    </div>
  );
}

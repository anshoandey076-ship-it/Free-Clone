import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  AudioLines,
  AlertCircle,
  ArrowLeft,
  Volume2,
  VolumeX,
  Mail,
  User,
  ShieldCheck,
  Check,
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
import PasswordField from './PasswordField';
import OtpInput from './OtpInput';
import GlideTabs from './GlideTabs';
import ActionButton from './ActionButton';
import MagneticButton from './MagneticButton';
import { createAudioFeedback } from '../lib/audioFeedback';
import { useButtonFeedback } from '../lib/useButtonFeedback';

const INTERNAL_EMAIL_DOMAIN = 'mymusic.local';
const FORM_ID = 'auth-modal';

function Mascot({ typing, revealed }) {
  return (
    <div
      aria-hidden="true"
      className={`auth-mascot ${typing ? 'is-typing' : ''} ${revealed ? 'is-revealed' : ''}`}
    >
      <svg viewBox="0 0 112 112" className="w-28 h-28" fill="none">
        {/* VibeStream studio headphone arc */}
        <path
          d="M19 58v-7a37 37 0 0 1 74 0v7"
          stroke="#1ED760"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="13" y="52" width="8" height="17" rx="4" fill="#1ED760" />
        <rect x="91" y="52" width="8" height="17" rx="4" fill="#1ED760" />

        {/* Big panda ears */}
        <circle cx="30" cy="29" r="13" fill="#1E1E1E" stroke="#121212" strokeWidth="2" />
        <circle cx="82" cy="29" r="13" fill="#1E1E1E" stroke="#121212" strokeWidth="2" />
        <circle cx="30" cy="29" r="6" fill="#2C2C2C" />
        <circle cx="82" cy="29" r="6" fill="#2C2C2C" />

        {/* Chubby warm off-white panda face */}
        <ellipse cx="56" cy="61" rx="34" ry="30" fill="#F2F2F0" stroke="#121212" strokeWidth="2" />

        {/* Panda eye patches */}
        <ellipse cx="42" cy="56" rx="10" ry="11.5" transform="rotate(-12 42 56)" fill="#1C1C1C" />
        <ellipse cx="70" cy="56" rx="10" ry="11.5" transform="rotate(12 70 56)" fill="#1C1C1C" />

        {/* Expressive eyes */}
        <g className="auth-mascot__eye auth-mascot__eye--left">
          <circle cx="43" cy="55.5" r="4.2" fill="#FFFFFF" />
          <circle cx="43.6" cy="55.5" r="2.1" fill="#121212" />
          <circle cx="44.4" cy="54.5" r="0.9" fill="#FFFFFF" />
        </g>
        <g className="auth-mascot__eye auth-mascot__eye--right">
          <circle cx="69" cy="55.5" r="4.2" fill="#FFFFFF" />
          <circle cx="68.4" cy="55.5" r="2.1" fill="#121212" />
          <circle cx="69.2" cy="54.5" r="0.9" fill="#FFFFFF" />
        </g>

        {/* Nose & calm smile */}
        <ellipse cx="56" cy="66.5" rx="4.6" ry="3" fill="#1C1C1C" />
        <path
          d="M50 72.5c2.4 2.4 4 2.4 6 0c2 2.4 3.6 2.4 6 0"
          stroke="#1C1C1C"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Big panda hands/paws covering both eyes during password entry */}
        <g className="auth-mascot__paw auth-mascot__paw--left">
          <ellipse cx="40" cy="56" rx="14.5" ry="12.5" transform="rotate(-8 40 56)" fill="#1E1E1E" stroke="#121212" strokeWidth="2" />
          <circle cx="34" cy="53" r="2.4" fill="#343434" />
          <circle cx="40" cy="51" r="2.4" fill="#343434" />
          <circle cx="46" cy="53" r="2.4" fill="#343434" />
          <ellipse cx="40" cy="60" rx="5.2" ry="3.5" fill="#343434" />
        </g>
        <g className="auth-mascot__paw auth-mascot__paw--right">
          <ellipse cx="72" cy="56" rx="14.5" ry="12.5" transform="rotate(8 72 56)" fill="#1E1E1E" stroke="#121212" strokeWidth="2" />
          <circle cx="66" cy="53" r="2.4" fill="#343434" />
          <circle cx="72" cy="51" r="2.4" fill="#343434" />
          <circle cx="78" cy="53" r="2.4" fill="#343434" />
          <ellipse cx="72" cy="60" rx="5.2" ry="3.5" fill="#343434" />
        </g>
      </svg>
    </div>
  );
}

function SlideToLogin({ label, disabled, disabledReason, loading, success, onComplete }) {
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
      className={`relative h-11 rounded-full border overflow-hidden select-none flex items-center justify-center transition-colors ${
        disabled
          ? 'bg-[#181818] border-white/10 opacity-55 cursor-not-allowed'
          : success
          ? 'bg-[#1ED760] border-[#1ED760] text-black cursor-default'
          : 'bg-[#161616] border-white/15 hover:border-[#1ED760]/50 cursor-grab active:cursor-grabbing'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-[#1ED760]/20 transition-[width] duration-75"
        style={{ width: `${effectivePct}%` }}
      />
      <div
        aria-hidden="true"
        className={`absolute top-1 left-1 w-9 h-9 rounded-full flex items-center justify-center transition-[left,background-color] duration-100 ${
          success ? 'bg-black text-[#1ED760]' : 'bg-[#1ED760] text-black shadow-md'
        }`}
        style={{ left: `calc(${effectivePct * 0.01} * (100% - 44px) + 4px)` }}
      >
        {success ? <Check className="w-4 h-4 stroke-[3]" /> : <ChevronRight className="w-4 h-4 stroke-[2.5]" />}
      </div>
      <span className={`relative z-[1] text-xs font-bold tracking-wide ${success ? 'text-black' : 'text-[#B3B3B3]'}`}>
        {success ? 'Unlocked!' : loading ? 'Signing in…' : label}
      </span>
    </div>
  );
}

function fieldClass(invalid) {
  return `w-full h-12 rounded-[12px] bg-[#111111] border px-3.5 text-base text-white placeholder-[#737373] outline-none transition-colors ${
    invalid
      ? 'border-[#FF4D4D] focus:border-[#FF4D4D]'
      : 'border-white/[0.12] focus:border-[#1ED760] focus:ring-2 focus:ring-[#1ED760]/25'
  }`;
}

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'signin',
  onAuthenticated,
  asPage = false,
}) {
  const [entry, setEntry] = useState('email');
  const [mode, setMode] = useState(initialMode === 'signup' ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [attempted, setAttempted] = useState(false);

  const [screen, setScreen] = useState('form');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('signin');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpStatus, setOtpStatus] = useState('idle');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const [transitioning, setTransitioning] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [muted, setMuted] = useState(false);
  const sendOtpFeedback = useButtonFeedback(750);

  const feedback = useMemo(() => createAudioFeedback(), []);
  const dialogRef = useRef(null);
  const submitWrapRef = useRef(null);
  const emailRef = useRef(null);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const openerRef = useRef(null);
  const successRef = useRef(false);

  const clearFieldError = (key) =>
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev));

  const focusField = (key) => {
    const target =
      key === 'email'
        ? emailRef.current
        : key === 'username'
          ? usernameRef.current
          : passwordRef.current;
    target?.focus?.();
  };

  const firstInvalid = (errors) =>
    Object.keys(errors).find((key) => errors[key]) || null;

  useEffect(() => {
    if (!isOpen) return undefined;
    successRef.current = false;
    setEntry('email');
    setMode(initialMode === 'signup' ? 'signup' : 'signin');
    setEmail('');
    setUsername('');
    setPassword('');
    setError('');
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
    setTransitioning(false);
    openerRef.current = document.activeElement;

    const frame = window.requestAnimationFrame(() => {
      if (screen === 'otp') return;
      (entry === 'demo' ? usernameRef.current : emailRef.current)?.focus?.();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen || transitioning) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      const list = Array.from(focusable).filter((el) => el.offsetParent !== null);
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, transitioning, onClose]);

  useEffect(() => {
    return () => {
      feedback.dispose();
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
    if (!isOpen || successRef.current) return;
    return () => {
      const opener = openerRef.current;
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
    };
  }, [isOpen]);

  const startCooldown = () => setCooldown(OTP_RESEND_COOLDOWN);

  const requestCode = useCallback(
    async (targetEmail, purpose) => {
      if (!supabase || !targetEmail) {
        setOtpError('Enter a valid email address first.');
        return false;
      }
      setOtpSubmitting(true);
      setOtpError('');
      setOtpStatus('idle');
      try {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: targetEmail,
          options: {
            emailRedirectTo: window.location.origin,
            shouldCreateUser: purpose === 'signin',
          },
        });
        if (otpError) throw otpError;
        setOtpEmail(targetEmail);
        setOtpPurpose(purpose);
        setOtpCode('');
        setOtpStatus('idle');
        setAttempts(0);
        setScreen('otp');
        startCooldown();
        feedback.play('otp');
        return true;
      } catch (err) {
        setOtpError(
          mapAuthError(err, { action: 'resend', entry: 'email', mode: 'signin' })
        );
        return false;
      } finally {
        setOtpSubmitting(false);
      }
    },
    [feedback]
  );

  const beginOtpForEmail = useCallback(
    async (targetEmail, purpose) => {
      const ok = await requestCode(targetEmail, purpose);
      if (!ok) setScreen('form');
      return ok;
    },
    [requestCode]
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
        const { error } = await supabase.auth.verifyOtp({
          email: otpEmail,
          token: code,
          type: 'email',
        });
        if (error) throw error;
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

  const finishAuth = useCallback(async () => {
    if (transitioning) return;
    setTransitioning(true);
    feedback.play('success');

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const rect = submitWrapRef.current?.getBoundingClientRect?.();

    if (reduceMotion || !rect) {
      successRef.current = true;
      onAuthenticated?.();
      onClose();
      setTransitioning(false);
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'auth-transition-overlay';
    overlay.style.clipPath = `inset(${rect.top}px ${Math.max(0, window.innerWidth - rect.right)}px ${Math.max(0, window.innerHeight - rect.bottom)}px ${rect.left}px)`;
    overlay.style.pointerEvents = 'auto';
    document.body.appendChild(overlay);

    await new Promise((resolve) => requestAnimationFrame(() => {
      overlay.style.transition = 'clip-path 420ms cubic-bezier(0.76, 0, 0.24, 1)';
      overlay.style.clipPath = 'inset(0px)';
      window.setTimeout(resolve, 430);
    }));

    overlay.remove();
    successRef.current = true;
    onAuthenticated?.();
    onClose();
    setTransitioning(false);
  }, [feedback, onAuthenticated, onClose, transitioning]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Check your environment variables.');
      return;
    }
    setAttempted(true);
    setError('');

    const result = validateCredentials({
      mode,
      entry,
      email,
      username,
      password,
    });
    if (Object.keys(result.errors).length > 0) {
      setFieldErrors(result.errors);
      const invalid = firstInvalid(result.errors);
      if (invalid === 'email') focusField('email');
      else if (invalid === 'username') focusField('username');
      else focusField('password');
      return;
    }
    setFieldErrors({});
    setLoading(true);
    feedback.play('focus');

    try {
      if (entry === 'demo') {
        const internalEmail = `${result.values.username}@${INTERNAL_EMAIL_DOMAIN}`;
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password: result.values.password,
        });
        if (signInError) throw signInError;
        await finishAuth();
        return;
      }

      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: result.values.email,
          password: result.values.password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;
        if (data?.session) {
          await finishAuth();
          return;
        }
        const started = await beginOtpForEmail(result.values.email, 'signup');
        if (!started) setError('We could not send the verification code. Please try again.');
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: result.values.email,
        password: result.values.password,
      });
      if (signInError) {
        if (/not confirmed/i.test(signInError.message)) {
          const started = await beginOtpForEmail(result.values.email, 'signin');
          if (!started) setError('We could not send the verification code. Please try again.');
          return;
        }
        throw signInError;
      }
      if (data?.session) {
        await finishAuth();
        return;
      }
      const started = await beginOtpForEmail(result.values.email, 'signin');
      if (!started) setError('We could not start the code sign-in. Please try again.');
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
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) throw error;
    } catch (err) {
      setGoogleLoading(false);
      setError(mapAuthError(err, { action: 'google' }));
      feedback.play('error');
    }
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'signup' && entry === 'demo') return;
    setMode(nextMode);
    setPassword('');
    setError('');
    setFieldErrors({});
    setAttempted(false);
    feedback.play('toggle');
    window.requestAnimationFrame(() => {
      (nextMode === 'signin' ? emailRef.current : emailRef.current)?.focus?.();
    });
  };

  const toggleEntry = () => {
    const nextEntry = entry === 'email' ? 'demo' : 'email';
    if (nextEntry === 'demo') {
      setEntry('demo');
      setMode('signin');
      setEmail('');
    } else {
      setEntry('email');
      setPassword('');
    }
    setUsername('');
    setPassword('');
    setError('');
    setFieldErrors({});
    feedback.play('toggle');
    window.requestAnimationFrame(() => {
      (nextEntry === 'demo' ? usernameRef.current : emailRef.current)?.focus?.();
    });
  };

  const editEmail = () => {
    setScreen('form');
    setOtpCode('');
    setOtpError('');
    setOtpStatus('idle');
    setOtpSubmitting(false);
    setCooldown(0);
    window.requestAnimationFrame(() => emailRef.current?.focus?.());
  };

  const resend = async () => {
    if (cooldown > 0 || otpSubmitting) return;
    const ok = await requestCode(otpEmail, otpPurpose);
    if (!ok) setOtpError('We could not send a new code. Please try again.');
  };

  const passwordAnalysis = useMemo(() => analyzePassword(password), [password]);
  const emailValid =
    entry === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
  const usernameValid =
    entry === 'demo' && /^[a-z0-9_]{3,30}$/.test(username);

  const disabledReason = useMemo(() => {
    if (!isSupabaseConfigured || !supabase) return 'Supabase is not configured';
    if (entry === 'demo') {
      if (!username) return 'Enter your legacy demo username';
      if (!usernameValid) return 'Username needs 3–30 lowercase letters, numbers, or _';
      if (!password) return 'Enter your password';
      return '';
    }
    if (!email.trim()) return 'Enter your email address';
    if (!emailValid) return 'Enter a valid email address';
    if (!password) return 'Enter your password';
    if (mode === 'signup') {
      if (password.length < PASSWORD_MIN_LENGTH) {
        return `Password needs ${PASSWORD_MIN_LENGTH - password.length} more character${
          PASSWORD_MIN_LENGTH - password.length === 1 ? '' : 's'
        }`;
      }
      if (passwordAnalysis.isCommon) {
        return 'Choose a less common password or tap Suggest';
      }
    }
    return '';
  }, [entry, email, emailValid, username, usernameValid, password, mode, passwordAnalysis]);

  const submitDisabled = Boolean(disabledReason);

  const title =
    screen === 'otp'
      ? 'Enter your code'
      : entry === 'demo'
        ? 'Legacy demo sign in'
        : mode === 'signin'
          ? 'Sign in to VibeStream'
          : 'Create a free account';

  const subtitle =
    screen === 'otp'
      ? `We sent a 6-digit code to ${maskEmail(otpEmail)}.`
      : entry === 'demo'
        ? 'Use the username and password of an existing legacy demo account.'
        : mode === 'signin'
          ? 'Sync liked songs and playlists across PC and mobile.'
          : 'New here? Create an account to sync your library across devices.';

  const emailInvalid = attempted && Boolean(fieldErrors.email);
  const usernameInvalid = attempted && Boolean(fieldErrors.username);
  const passwordInvalid = attempted && Boolean(fieldErrors.password);

  if (!isOpen) return null;

  const wrapperClass = asPage
    ? 'w-full min-h-[calc(100dvh-160px)] md:min-h-[calc(100dvh-96px)] flex flex-col items-center justify-center px-4 py-8 sm:py-12'
    : 'fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4';

  const cardClass = asPage
    ? 'privacy-glass w-full max-w-[440px] rounded-[20px] p-6 sm:p-8'
    : 'privacy-glass w-full max-w-[420px] rounded-[20px] p-6 max-h-[calc(100dvh-32px)] overflow-y-auto animate-modal-enter';

  return (
    <div
      className={wrapperClass}
      onClick={asPage ? undefined : onClose}
    >
      {asPage && (
        <div className="w-full max-w-[440px] flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#B3B3B3] hover:text-white transition-colors btn-press btn-focus"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to VibeStream</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="VibeStream Home"
            className="inline-flex items-center gap-2 text-white hover:opacity-90 transition-opacity btn-press btn-focus"
          >
            <span className="w-7 h-7 rounded-md bg-[#1ED760] flex items-center justify-center">
              <AudioLines className="w-4 h-4 text-black stroke-[2.5]" />
            </span>
            <span className="text-sm font-bold">VibeStream</span>
          </button>
        </div>
      )}

      <div
        ref={dialogRef}
        role={asPage ? 'region' : 'dialog'}
        aria-modal={asPage ? undefined : 'true'}
        aria-labelledby={`${FORM_ID}-title`}
        aria-describedby={`${FORM_ID}-desc`}
        onClick={asPage ? undefined : (event) => event.stopPropagation()}
        className={cardClass}
      >
        <div className="relative mb-4">
          <div className="flex items-center justify-end gap-1 mb-1">
            <button
              type="button"
              className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
              onClick={() => {
                const next = !muted;
                feedback.setMuted(next);
                setMuted(next);
                feedback.play(next ? 'toggle' : 'focus');
              }}
              title={muted ? 'Unmute UI sound effects' : 'Mute UI sound effects'}
              aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
              aria-pressed={muted}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {!asPage && (
              <button
                type="button"
                onClick={onClose}
                title="Close"
                aria-label="Close sign in dialog"
                className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          <div className="flex flex-col items-center text-center">
            <Mascot typing={passwordFocused || (revealed && password.length > 0)} revealed={revealed} />
            <h2
              id={`${FORM_ID}-title`}
              className="text-xl font-semibold text-white leading-7 mt-2 text-balance"
            >
              {title}
            </h2>
            <p id={`${FORM_ID}-desc`} className="text-xs text-[#A3A3A3] mt-1 max-w-[34ch] text-pretty">
              {subtitle}
            </p>
          </div>
        </div>

        {screen === 'form' && (
          <>
            <GlideTabs
              id={`${FORM_ID}-mode`}
              tabs={[
                { id: 'signin', label: 'Sign In' },
                { id: 'signup', label: 'Sign Up' },
              ]}
              value={mode}
              onChange={switchMode}
              disabledValue={entry === 'demo' ? 'signup' : null}
              ariaLabel="Sign in or sign up"
            />

            {entry === 'demo' && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#242424] border border-white/10 px-3 py-2 text-[11px] text-[#B3B3B3]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1ED760] shrink-0" />
                <span>
                  Legacy demo account. Sign-up is unavailable; password reset is routed to support.
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-md bg-[#242424] border border-[#FF4D4D] p-3 flex items-start gap-2 text-xs text-white"
              >
                <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
                <span className="break-words">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-4">
              {entry === 'email' ? (
                <div>
                  <label htmlFor={`${FORM_ID}-email`} className="block text-xs font-semibold text-[#B3B3B3] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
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
                      onChange={(event) => {
                        setEmail(event.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="you@example.com"
                      disabled={loading || googleLoading}
                      aria-invalid={emailInvalid ? 'true' : undefined}
                      aria-describedby={emailInvalid ? `${FORM_ID}-email-error` : undefined}
                      className={`${fieldClass(emailInvalid)} pr-9`}
                    />
                    {emailValid && !emailInvalid && (
                      <span className="form-valid-tick" aria-hidden="true">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  {emailInvalid && (
                    <p id={`${FORM_ID}-email-error`} role="alert" className="mt-1.5 text-[11px] text-[#FF6B6B]">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor={`${FORM_ID}-username`} className="block text-xs font-semibold text-[#B3B3B3] mb-1.5">
                    Legacy username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${FORM_ID}-username`}
                      ref={usernameRef}
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={username}
                      onChange={(event) => {
                        setUsername(
                          event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                        );
                        clearFieldError('username');
                      }}
                      placeholder="your_username"
                      maxLength={30}
                      disabled={loading || googleLoading}
                      aria-invalid={usernameInvalid ? 'true' : undefined}
                      aria-describedby={usernameInvalid ? `${FORM_ID}-username-error` : `${FORM_ID}-username-help`}
                      className={`${fieldClass(usernameInvalid)} pl-10`}
                    />
                  </div>
                  <p id={`${FORM_ID}-username-help`} className="text-[11px] text-[#888] mt-1">
                    Lowercase letters, numbers, and underscores only. Existing legacy accounts only.
                  </p>
                  {usernameInvalid && (
                    <p id={`${FORM_ID}-username-error`} role="alert" className="mt-1.5 text-[11px] text-[#FF6B6B]">
                      {fieldErrors.username}
                    </p>
                  )}
                </div>
              )}

              <PasswordField
                id={`${FORM_ID}-password`}
                label="Password"
                value={password}
                onChange={(value) => {
                  setPassword(value);
                  clearFieldError('password');
                }}
                autoComplete={entry === 'demo' || mode === 'signin' ? 'current-password' : 'new-password'}
                name="password"
                placeholder={mode === 'signup' ? '12+ characters' : 'Enter password'}
                inputRef={passwordRef}
                disabled={loading || googleLoading}
                error={passwordInvalid ? fieldErrors.password : ''}
                showStrength={mode === 'signup'}
                audio={feedback}
                onRevealChange={setRevealed}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              />

              {entry === 'email' && mode === 'signin' && (
                <div className="flex items-center justify-between pt-0.5">
                  <button
                    type="button"
                    data-loading={sendOtpFeedback.isLoading || undefined}
                    data-success={sendOtpFeedback.isSuccess || undefined}
                    onClick={() => {
                      const target = normalizeEmail(email);
                      if (!target || !emailValid) {
                        setError('Enter a valid email address first.');
                        emailRef.current?.focus?.();
                        return;
                      }
                      setError('');
                      sendOtpFeedback.run(() => beginOtpForEmail(target, 'signin'));
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1ED760] hover:underline cursor-pointer btn-press btn-focus"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send code to email</span>
                  </button>
                </div>
              )}

              <MagneticButton containerRef={submitWrapRef} className="block w-full">
                <ActionButton
                  type="submit"
                  loading={loading}
                  success={transitioning}
                  disabled={submitDisabled || googleLoading}
                  disabledReason={disabledReason}
                  className="mt-1"
                >
                  {loading
                    ? entry === 'demo'
                      ? 'Signing in…'
                      : mode === 'signup'
                        ? 'Creating account…'
                        : 'Signing in…'
                    : transitioning
                      ? 'Welcome back'
                      : entry === 'demo'
                        ? 'Sign in'
                        : mode === 'signup'
                          ? 'Create Free Account'
                          : 'Sign In'}
                </ActionButton>
              </MagneticButton>
            </form>

            {entry === 'email' && (
              <div className="mt-3">
                <div className="flex items-center gap-3 my-3">
                  <span className="h-px flex-1 bg-white/10" />
                  <span className="text-[11px] text-[#888] uppercase tracking-wider">or</span>
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <ActionButton
                  type="button"
                  variant="secondary"
                  loading={googleLoading}
                  disabled={!supabase || loading}
                  disabledReason={!supabase ? 'Supabase is not configured' : undefined}
                  onClick={handleGoogle}
                >
                  {!googleLoading && (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.27a12 12 0 0 0 0 10.8l4.01-3.1z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75z"
                      />
                    </svg>
                  )}
                  <span>{googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}</span>
                </ActionButton>
              </div>
            )}

            <div className="mt-4 flex items-center justify-center">
              <button
                type="button"
                onClick={toggleEntry}
                className="text-xs text-[#A3A3A3] hover:text-white font-medium cursor-pointer btn-press btn-focus"
              >
                {entry === 'email' ? 'Sign in with legacy username' : 'Use email instead'}
              </button>
            </div>
          </>
        )}

        {screen === 'otp' && (
          <div className="mt-4 otp-screen">
            <button
              type="button"
              onClick={editEmail}
              className="inline-flex items-center gap-1.5 text-xs text-[#B3B3B3] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Edit email
            </button>

            <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#242424] border border-white/10 p-3 text-xs text-[#B3B3B3]">
              <Mail className="w-4 h-4 text-[#1ED760] shrink-0 mt-0.5" />
              <span>
                Check your inbox for the 6-digit code. If it does not arrive, check spam or request a new code.
              </span>
            </div>

            {otpError && (
              <div
                role="alert"
                className="mt-3 rounded-md bg-[#242424] border border-[#FF4D4D] p-3 flex items-start gap-2 text-xs text-white"
              >
                <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
                <span className="break-words">{otpError}</span>
              </div>
            )}

            <div className="mt-4">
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
                autoFocus={screen === 'otp'}
                describedBy={`${FORM_ID}-otp-help`}
              />
              <p id={`${FORM_ID}-otp-help`} className="mt-2 text-[11px] text-[#888]">
                Enter the 6-digit code. It auto-submits when complete.
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B3B3B3]">
              <span>
                Attempts left: {Math.max(0, 5 - attempts)}
                {cooldown > 0 ? ` · New code in ${cooldown}s` : ''}
              </span>
              <button
                type="button"
                onClick={resend}
                disabled={cooldown > 0 || otpSubmitting}
                data-disabled-reason={
                  otpSubmitting
                    ? 'Sending verification code…'
                    : cooldown > 0
                      ? `Wait ${cooldown}s before requesting a new code`
                      : undefined
                }
                title={
                  cooldown > 0
                    ? `Wait ${cooldown}s before requesting a new code`
                    : 'Resend verification code'
                }
                className="font-semibold text-[#1ED760] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>

            <div className="mt-3">
              <SlideToLogin
                label={otpStatus === 'success' ? 'Verified' : 'Slide to verify & sign in'}
                disabled={!isCompleteOtp(otpCode)}
                disabledReason={`Enter ${Math.max(0, 6 - otpCode.length)} more digit${6 - otpCode.length === 1 ? '' : 's'} to verify`}
                loading={otpSubmitting}
                success={otpStatus === 'success'}
                onComplete={() => verifyOtp()}
              />
              {!isCompleteOtp(otpCode) && (
                <p className="mt-1.5 text-center text-[11px] text-[#B3B3B3]">
                  Enter {Math.max(0, 6 - otpCode.length)} more digit{6 - otpCode.length === 1 ? '' : 's'} to verify
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={editEmail}
              className="mt-2 w-full text-center text-[11px] text-[#B3B3B3] hover:text-white cursor-pointer"
            >
              Use a different email
            </button>
          </div>
        )}

        {!supabase && (
          <p className="mt-4 text-[11px] text-[#FF6B6B]">
            Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, then rebuild.
          </p>
        )}

        {googleLoading && (
          <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#B3B3B3]">
            <span className="w-3.5 h-3.5 border-2 border-white/25 border-t-white rounded-full animate-spin" />
            Redirecting to Google…
          </p>
        )}
      </div>
    </div>
  );
}
import { useEffect, useRef } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { OTP_LENGTH, normalizeOtp, appendOtp, isCompleteOtp } from '../lib/auth';

export default function OtpInput({
  id,
  value,
  onChange,
  onSubmit,
  submitting = false,
  disabled = false,
  error = '',
  status = 'idle',
  autoFocus = false,
  inputRef,
  describedBy,
}) {
  const inputRefInternal = useRef(null);
  const submittedRef = useRef(false);
  const complete = isCompleteOtp(value);
  const canSubmit = complete && !submitting && !disabled;

  const setRefs = (node) => {
    if (typeof inputRef === 'function') inputRef(node);
    else if (inputRef) inputRef.current = node;
    inputRefInternal.current = node;
  };

  useEffect(() => {
    if (!complete) submittedRef.current = false;
  }, [complete]);

  useEffect(() => {
    if (canSubmit && !submittedRef.current) {
      submittedRef.current = true;
      onSubmit?.();
    }
  }, [canSubmit, onSubmit]);

  // Progressive WebOTP auto-fill when supported on mobile browsers
  useEffect(() => {
    if (disabled || submitting || !('OTPCredential' in window) || !navigator.credentials?.get) {
      return undefined;
    }
    const controller = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ['sms'] }, signal: controller.signal })
      .then((cred) => {
        if (cred?.code) {
          const next = normalizeOtp(cred.code);
          if (next) onChange(next);
        }
      })
      .catch(() => {
        /* ignore unsupported or aborted WebOTP */
      });
    return () => controller.abort();
  }, [disabled, submitting, onChange]);

  const handleChange = (event) => {
    const next = normalizeOtp(event.target.value);
    if (next !== value) onChange(next);
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') || '';
    const next = appendOtp(value, pasted);
    onChange(next);
    if (isCompleteOtp(next)) {
      submittedRef.current = true;
      onSubmit?.();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Backspace' && value === '') {
      event.preventDefault();
    }
  };

  return (
    <div
      className={`otp-field ${error ? 'has-error' : ''} ${
        status === 'checking' ? 'is-checking' : ''
      } ${status === 'success' ? 'is-success' : ''}`}
    >
      <div className="otp-field__tiles" aria-hidden="true" key={error ? 'error' : 'ready'}>
        {Array.from({ length: OTP_LENGTH }).map((_, index) => {
          const char = value[index] || '';
          const filled = index < value.length;
          const active = index === value.length && value.length < OTP_LENGTH;
          return (
            <span
              key={index}
              style={status === 'success' ? { transitionDelay: `${index * 35}ms` } : undefined}
              className={`otp-field__tile ${filled ? 'is-filled' : ''} ${
                active ? 'is-active' : ''
              }`}
            >
              {char ? (
                <span key={`${index}-${char}`} className="otp-field__digit">
                  {char}
                </span>
              ) : (
                ''
              )}
            </span>
          );
        })}
        <input
          ref={setRefs}
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          value={value}
          onChange={handleChange}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-label="One-time verification code"
          aria-describedby={describedBy}
          className="otp-field__input"
        />
      </div>

      <span className="sr-only" aria-live="polite">
        {value.length} of {OTP_LENGTH} digits
        {status === 'checking' ? ', verifying' : ''}
        {status === 'success' ? ', verified' : ''}
        {error ? `, ${error}` : ''}
      </span>

      {status === 'checking' && (
        <span className="otp-field__status" role="status">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Checking code…
        </span>
      )}
      {status === 'success' && (
        <span className="otp-field__status otp-field__status--success" role="status">
          <Check className="w-3.5 h-3.5" />
          Code verified
        </span>
      )}
    </div>
  );
}
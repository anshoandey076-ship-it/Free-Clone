import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, Copy, Check, X, Wand2 } from 'lucide-react';
import {
  analyzePassword,
  generatePassword,
  PASSWORD_MIN_LENGTH,
} from '../lib/auth';

const AMBIENT = /[il1Lo0O]/g;

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function PasswordField({
  id,
  label = 'Password',
  value,
  onChange,
  onBlur,
  placeholder = 'Enter password',
  autoComplete = 'current-password',
  name = 'password',
  inputRef,
  disabled = false,
  error = '',
  showStrength = true,
  audio,
  onStrengthChange,
  onRevealChange,
  ...rest
}) {
  const [visible, setVisible] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generated, setGenerated] = useState('');
  const [copyState, setCopyState] = useState('idle');
  const [genLength, setGenLength] = useState(16);
  const [options, setOptions] = useState({
    uppercase: true,
    lowercase: true,
    digits: true,
    symbols: true,
    avoidAmbiguous: true,
  });

  const analysis = useMemo(() => analyzePassword(value), [value]);
  const strengthLabel = showStrength ? analysis.label : '';
  const strengthPct = showStrength && value.length > 0 ? Math.max(12, analysis.score * 25) : 0;
  const strengthColor =
    analysis.isCommon || analysis.score <= 0
      ? '#FF4D4D'
      : analysis.score === 1
        ? '#F88A03'
        : analysis.score === 2
          ? '#F0D24A'
          : '#1ED760';
  const describedBy = `${id}-strength${error ? ` ${id}-error` : ''}`;

  useEffect(() => {
    onStrengthChange?.(analysis);
  }, [analysis, onStrengthChange]);

  const toggleReveal = () => {
    const next = !visible;
    setVisible(next);
    audio?.play(next ? 'reveal' : 'toggle');
    onRevealChange?.(next);
  };

  const openGenerator = () => {
    const next = !generatorOpen;
    setGeneratorOpen(next);
    if (next) audio?.play('focus');
  };

  const applyOptions = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const generate = () => {
    const next = generatePassword({ length: genLength, ...options });
    setGenerated(next);
    onChange(next);
    setCopyState('idle');
    audio?.play('strength');
  };

  const useGenerated = () => {
    setGeneratorOpen(false);
    setGenerated('');
  };

  const copyGenerated = async () => {
    if (!generated) return;
    const ok = await copyText(generated);
    setCopyState(ok ? 'copied' : 'failed');
    if (ok) audio?.play('toggle');
  };

  const suggestStrong = () => {
    const next = generatePassword({ length: genLength, ...options });
    setGenerated(next);
    onChange(next);
    setCopyState('idle');
    audio?.play('strength');
  };

  return (
    <div
      className={`password-field ${error ? 'has-error' : ''} ${visible ? 'is-revealed' : 'is-masked'} ${showStrength ? 'has-suggest' : ''} ${showStrength && value.length > 0 ? 'has-strength' : ''} ${showStrength && analysis.meetsMinimum ? 'is-strong' : ''}`}
      style={{
        '--strength-pct': `${strengthPct}%`,
        '--strength-color': strengthColor,
      }}
    >
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#B3B3B3] mb-1.5">
          {label}
        </label>
      )}
      <div className="password-field__control">
        <svg
          className="password-field__outline-svg"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          <rect
            x="1"
            y="1"
            width="calc(100% - 2px)"
            height="calc(100% - 2px)"
            rx="11"
            ry="11"
            pathLength="100"
            className="password-field__outline-track"
          />
          <rect
            x="1"
            y="1"
            width="calc(100% - 2px)"
            height="calc(100% - 2px)"
            rx="11"
            ry="11"
            pathLength="100"
            className="password-field__outline-fill"
            style={{
              strokeDasharray: 100,
              strokeDashoffset: 100 - (showStrength && value.length > 0 ? strengthPct : 0),
              stroke: strengthColor,
              opacity: showStrength && value.length > 0 ? 1 : 0,
            }}
          />
        </svg>
        <span className="password-field__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <rect x="4" y="10" width="16" height="10" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </span>

        <div className="password-field__mirror" aria-hidden="true">
          {Array.from(value).map((char, index) => (
            <span
              className={`password-field__glyph ${visible ? 'is-plain' : 'password-field__dot'}`}
              style={{ animationDelay: `${Math.min(index * 12, 120)}ms` }}
              key={`${index}-${visible ? 'p' : 'd'}`}
            >
              {visible ? char : '•'}
            </span>
          ))}
        </div>

        <input
          {...rest}
          id={id}
          ref={inputRef}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className="password-field__input !pr-4"
          spellCheck={false}
        />
      </div>

      {/* Show Password & AI Password Generator below the password input box */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-xs font-medium transition-colors btn-press btn-focus ${
            visible
              ? 'bg-[#222222] border-[#1ED760]/45 text-white'
              : 'bg-[#141414] hover:bg-[#1E1E1E] border-white/[0.1] text-[#B3B3B3] hover:text-white'
          }`}
          onClick={toggleReveal}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="w-3.5 h-3.5 text-[#1ED760]" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{visible ? 'Hide password' : 'Show password'}</span>
        </button>

        <div className="flex items-center gap-1.5">
          {showStrength && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-xs font-medium text-[#B3B3B3] hover:text-white transition-colors btn-press btn-focus"
              onClick={suggestStrong}
              aria-label="Suggest a strong password"
              title="Suggest strong password"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Suggest</span>
            </button>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-xs font-medium text-[#B3B3B3] hover:text-white transition-colors btn-press btn-focus"
            onClick={openGenerator}
            title="Generate a strong password"
            aria-label="Customize generated password"
            aria-expanded={generatorOpen}
            aria-haspopup="dialog"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#1ED760]" />
            <span>Generate</span>
          </button>
        </div>
      </div>

      {showStrength && (
        <div className="password-field__meter-row">
          <span className="password-field__help-inline">
            {error
              ? ''
              : `At least ${PASSWORD_MIN_LENGTH} chars, unique & mixed.`}
          </span>
          <span
            id={`${id}-strength`}
            className="strength-label"
            style={{ color: value.length > 0 ? strengthColor : undefined }}
            aria-live="polite"
          >
            {value.length > 0 ? strengthLabel : ''}
          </span>
        </div>
      )}

      {!showStrength && (
        <p id={`${id}-strength`} className="sr-only" aria-live="polite">
          {strengthLabel || ''}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="password-field__error">
          {error}
        </p>
      )}

      {generatorOpen && (
        <div className="generator-popover" role="dialog" aria-label="Password generator">
          <div className="generator-popover__head">
            <span className="text-xs font-bold text-white">Generate password</span>
            <button
              type="button"
              className="password-field__icon-btn"
              onClick={() => setGeneratorOpen(false)}
              aria-label="Close password generator"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="generator-field">
            <span className="generator-field__label">Length</span>
            <select
              className="generator-select"
              value={genLength}
              onChange={(event) => setGenLength(Number(event.target.value))}
            >
              {[12, 16, 20, 24, 32].map((length) => (
                <option key={length} value={length}>
                  {length}
                </option>
              ))}
            </select>
          </label>

          <div className="generator-options">
            {[
              ['uppercase', 'A-Z'],
              ['lowercase', 'a-z'],
              ['digits', '0-9'],
              ['symbols', '!@#$'],
            ].map(([key, label]) => (
              <label key={key} className="generator-option">
                <input
                  type="checkbox"
                  checked={options[key]}
                  onChange={(event) => applyOptions({ [key]: event.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
            <label className="generator-option">
              <input
                type="checkbox"
                checked={options.avoidAmbiguous}
                onChange={(event) => applyOptions({ avoidAmbiguous: event.target.checked })}
              />
              <span>Avoid ambiguous</span>
            </label>
          </div>

          <div className="generator-preview" aria-live="polite">
            {generated ? (
              <>
                <span className="generator-preview__value">{generated}</span>
                <button
                  type="button"
                  className="password-field__icon-btn"
                  onClick={copyGenerated}
                  aria-label="Copy generated password"
                >
                  {copyState === 'copied' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </>
            ) : (
              <span className="generator-preview__empty">Press generate to create a password</span>
            )}
          </div>
          {copyState === 'failed' && (
            <p className="generator-preview__empty">Copy unavailable. Use the password directly.</p>
          )}

          <div className="generator-popover__actions">
            <button type="button" className="btn-secondary" onClick={generate}>
              Generate
            </button>
            <button type="button" className="btn-primary" onClick={useGenerated} disabled={!generated}>
              Use generated password
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
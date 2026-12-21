import { describe, it, expect } from 'vitest';
import {
  PASSWORD_MIN_LENGTH,
  analyzePassword,
  generatePassword,
  validateCredentials,
  normalizeOtp,
  appendOtp,
  isCompleteOtp,
  maskEmail,
  normalizeEmail,
  normalizeUsername,
  mapAuthError,
} from '../src/lib/auth.js';

describe('password strength analysis', () => {
  it('requires 12 characters for signup and flags weak lengths', () => {
    const weak = analyzePassword('password');
    expect(weak.isCommon).toBe(true);
    expect(weak.meetsMinimum).toBe(false);
    expect(weak.segments).toHaveLength(4);
    expect(weak.label).toBe('Very weak');
  });

  it('scores a long mixed-password as strong', () => {
    const strong = analyzePassword('V1beStreaM-2026!x');
    expect(strong.length).toBeGreaterThanOrEqual(PASSWORD_MIN_LENGTH);
    expect(strong.score).toBe(4);
    expect(strong.meetsMinimum).toBe(true);
    expect(strong.segments.every(Boolean)).toBe(true);
  });

  it('describes strength accessibly without relying on color alone', () => {
    const analysis = analyzePassword('short');
    expect(analysis.description).toContain(analysis.label);
    expect(analysis.description).toContain('at least 12 characters');
  });
});

describe('secure password generation', () => {
  it('produces the requested length and avoids ambiguous characters when asked', () => {
    const generated = generatePassword({ length: 24, avoidAmbiguous: true });
    expect(generated).toHaveLength(24);
    expect(generated).not.toMatch(/[il1Lo0O]/);
  });

  it('includes at least one character from every enabled character set', () => {
    const generated = generatePassword({
      length: 32,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
    });
    expect(generated).toMatch(/[A-Z]/);
    expect(generated).toMatch(/[a-z]/);
    expect(generated).toMatch(/\d/);
    expect(generated).toMatch(/[^A-Za-z0-9]/);
  });

  it('clamps lengths and falls back safely when no sets are enabled', () => {
    expect(generatePassword({ length: 2 })).toHaveLength(16);
    const fallback = generatePassword({ length: 12, uppercase: false, lowercase: false, digits: false, symbols: false });
    expect(fallback).toHaveLength(12);
  });
});

describe('credential validation', () => {
  it('requires email, password, and 12 characters for email signup', () => {
    const result = validateCredentials({ mode: 'signup', entry: 'email', email: 'User@Example.com', password: 'short' });
    expect(result.errors.email).toBeUndefined();
    expect(result.errors.password).toContain('at least 12');
    expect(result.values.email).toBe('user@example.com');
  });

  it('requires a legacy demo username and forbids demo signup copy', () => {
    const result = validateCredentials({ mode: 'signup', entry: 'demo', username: '!!!', password: 'abcdefghijkl' });
    expect(result.errors.username).toMatch(/3–30|Enter your legacy/);
  });

  it('normalizes usernames and emails', () => {
    expect(normalizeUsername('  My_Name_1 ')).toBe('my_name_1');
    expect(normalizeEmail('  MIXED@Example.COM ')).toBe('mixed@example.com');
  });
});

describe('OTP normalization', () => {
  it('strips spaces, hyphens, and letters while capping at six digits', () => {
    expect(normalizeOtp(' 12-34 56abc ')).toBe('123456');
    expect(normalizeOtp('123456789')).toBe('123456');
  });

  it('appends pastes and detects completion', () => {
    expect(appendOtp('123', '456')).toBe('123456');
    expect(appendOtp('123', '456789')).toBe('123456');
    expect(appendOtp('', '1 2')).toBe('12');
    expect(isCompleteOtp('123-456')).toBe(true);
    expect(isCompleteOtp('12345')).toBe(false);
  });
});

describe('email masking', () => {
  it('masks the local part while preserving the domain', () => {
    expect(maskEmail('alex@example.com')).toBe('a***@example.com');
    expect(maskEmail('a@example.com')).toBe('a**@example.com');
  });
});

describe('auth error mapping', () => {
  it('maps invalid credentials distinctly', () => {
    expect(mapAuthError({ message: 'Invalid login credentials' })).toContain('Incorrect email or password');
  });

  it('maps unconfirmed emails to OTP next steps', () => {
    expect(mapAuthError({ message: 'Email not confirmed' }, { action: 'signin' })).toContain('6-digit code');
  });

  it('maps expired codes and rate limits', () => {
    expect(mapAuthError({ message: 'OTP has expired' })).toContain('expired');
    expect(mapAuthError({ message: 'Too many requests' })).toContain('Too many attempts');
  });

  it('maps network failures without leaking details', () => {
    expect(mapAuthError({ message: 'Failed to fetch' })).toContain('Network error');
  });

  it('returns actionable copy for unknown provider errors', () => {
    expect(mapAuthError({ message: 'Email change failed' }, { action: 'signup' })).toBeTruthy();
  });
});
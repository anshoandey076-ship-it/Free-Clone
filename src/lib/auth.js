export const PASSWORD_MIN_LENGTH = 12;
export const OTP_LENGTH = 6;
export const OTP_RESEND_COOLDOWN = 60;

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  'password1234',
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty',
  'qwerty123',
  'letmein',
  'admin',
  'admin123',
  'welcome',
  'welcome123',
  'iloveyou',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'superman',
  'trustno1',
  'abc123',
  '111111',
  '000000',
  'passw0rd',
  'p@ssw0rd',
  'vibestream',
  'spotify',
  'listener',
  'playlist',
]);

const CLASS_PATTERNS = {
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  digit: /\d/,
  symbol: /[^A-Za-z0-9]/,
};

const LEVEL_LABELS = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];

const LEVEL_COLORS = ['bg-[#FF4D4D]', 'bg-[#F88A03]', 'bg-[#F0D24A]', 'bg-[#1ED760]', 'bg-[#1ED760]'];

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeUsername(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

export function analyzePassword(password) {
  const value = String(password ?? '');
  const length = value.length;
  const classes = Object.entries(CLASS_PATTERNS)
    .filter(([, pattern]) => pattern.test(value))
    .map(([name]) => name);

  const normalized = value.toLowerCase();
  const isCommon = normalized.length > 0 && COMMON_PASSWORDS.has(normalized);

  let score = 0;
  if (length >= PASSWORD_MIN_LENGTH) score += 2;
  else if (length >= 8) score += 1;
  if (classes.length >= 4) score += 2;
  else if (classes.length === 3) score += 1;
  if (isCommon) score = 0;

  score = Math.max(0, Math.min(4, score));

  const segments = Array.from({ length: 4 }, (_, index) => index < score);
  const label = isCommon ? 'Very weak' : LEVEL_LABELS[score];

  return {
    length,
    score,
    label,
    segments,
    colors: LEVEL_COLORS.slice(0, 4),
    meetsMinimum: length >= PASSWORD_MIN_LENGTH && !isCommon,
    isCommon,
    classes,
    description: buildStrengthDescription({ label, length, isCommon }),
  };
}

function buildStrengthDescription({ label, length, isCommon }) {
  if (isCommon) return 'This is a common password. Choose a unique one with at least 12 characters.';
  if (length < PASSWORD_MIN_LENGTH) {
    return `Password strength: ${label}. Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return `Password strength: ${label}. ${length} characters with a mix of character types.`;
}

export function getPasswordAriaDescription(analysis) {
  return analysis.description;
}

export function generatePassword(options = {}) {
  const {
    length = 16,
    uppercase = true,
    lowercase = true,
    digits = true,
    symbols = true,
    avoidAmbiguous = true,
  } = options;

  const requestedLength = Number.isFinite(length) ? Math.round(length) : 16;
  const safeLength = requestedLength < 12 ? 16 : Math.min(64, requestedLength);
  const pools = [];
  const addPool = (chars) => {
    if (chars.length > 0) pools.push(chars);
  };

  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const number = '0123456789';
  const symbol = '!@#$%^&*()-_=+[]{};:,.?/';

  const stripAmbiguous = (chars) =>
    avoidAmbiguous
      ? chars.replace(/[il1Lo0O]/g, '')
      : chars;

  addPool(stripAmbiguous(lower));
  if (uppercase) addPool(stripAmbiguous(upper));
  if (digits) addPool(stripAmbiguous(number));
  if (symbols) addPool(stripAmbiguous(symbol));

  const activePools = pools;
  if (activePools.length === 0) {
    addPool(stripAmbiguous(lower + upper + number + symbol));
  }

  const required = activePools.slice(0, 4);
  const chars = required.map((pool) => randomChar(pool));
  while (chars.length < safeLength) chars.push(randomChar(activePools.join('')));

  return secureShuffle(chars).slice(0, safeLength).join('');
}

function randomChar(pool) {
  const random = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(random);
    const max = Math.floor(0xffffffff / pool.length) * pool.length;
    let value;
    do {
      crypto.getRandomValues(random);
      value = random[0];
    } while (value >= max);
    return pool[value % pool.length];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function secureShuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const random = new Uint32Array(1);
    let randomValue;
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(random);
      randomValue = random[0] % (index + 1);
    } else {
      randomValue = Math.floor(Math.random() * (index + 1));
    }
    const swapIndex = index - randomValue;
    const tmp = result[index];
    result[index] = result[swapIndex];
    result[swapIndex] = tmp;
  }
  return result;
}

export function validateCredentials({ mode, entry = 'email', email, username, password } = {}) {
  const errors = {};
  const normalizedEmail = normalizeEmail(email);
  const normalizedUsername = normalizeUsername(username);

  if (entry === 'demo') {
    if (!normalizedUsername) errors.username = 'Enter your legacy demo username.';
    else if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
      errors.username = 'Username can only contain lowercase letters, numbers, and underscores (3–30 characters).';
    }
  } else {
    if (!normalizedEmail) errors.email = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
  }

  const passwordValue = String(password ?? '');
  if (!passwordValue) errors.password = 'Enter your password.';
  else if (mode === 'signup') {
    if (passwordValue.length < PASSWORD_MIN_LENGTH) {
      errors.password = `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
    } else if (analyzePassword(passwordValue).isCommon) {
      errors.password = 'That password is too common. Choose a unique one.';
    }
  }

  return { errors, values: { email: normalizedEmail, username: normalizedUsername, password: passwordValue } };
}

export function normalizeOtp(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isCompleteOtp(value) {
  const normalized = normalizeOtp(value);
  return normalized.length === OTP_LENGTH && /^\d{6}$/.test(normalized);
}

export function appendOtp(current, pasted) {
  const base = normalizeOtp(current);
  const incoming = normalizeOtp(pasted);
  if (!incoming) return base;
  const combined = normalizeOtp(`${base}${incoming}`);
  return combined;
}

export function maskEmail(email) {
  const value = normalizeEmail(email);
  const [local, domain] = value.split('@');
  if (!domain) return value;
  const keep = local.slice(0, 1);
  return `${keep}${'*'.repeat(Math.max(2, local.length - 1))}@${domain}`;
}

export function mapAuthError(error, context = {}) {
  const { mode = 'signin', entry = 'email', action = 'submit' } = context;
  const message = String(error?.message || error?.error_description || error || '');
  const lower = message.toLowerCase();

  if (!message) return 'Something went wrong. Please try again.';

  if (/failed to fetch|network error|load failed|offline/i.test(lower)) {
    return 'Network error. Check your connection and try again.';
  }
  if (/rate limit|too many requests|too many auth (requests|violations)|signal timed out/i.test(lower)) {
    return 'Too many attempts. Wait a moment and try again, or use a different sign-in method.';
  }
  if (/otp|one-time code|token has expired|code has expired|expired/i.test(lower)) {
    return 'That code has expired. Request a new code to continue.';
  }
  if (/invalid (otp|token|one-time|email|verification)|not found|wrong code|incorrect/i.test(lower)) {
    return 'That code is not correct. Check the email and try again.';
  }
  if (/email not confirmed|confirm your email|not confirmed/i.test(lower)) {
    if (action === 'signup') {
      return 'Account created. Enter the 6-digit code sent to your email to confirm it.';
    }
    return 'Your email is not confirmed yet. Enter the 6-digit code sent to your email.';
  }
  if (/already registered|already been registered|user already exists|already in use/i.test(lower)) {
    return 'An account with this email already exists. Sign in instead, or try a different email.';
  }
  if (/invalid login credentials|invalid password|wrong password|email not found|user not found/i.test(lower)) {
    return 'Incorrect email or password. Please try again.';
  }
  if (/weak password|password (should|must|needs) be|too short|minimum/i.test(lower)) {
    return `Password does not meet requirements. Use at least ${PASSWORD_MIN_LENGTH} characters, including a mix of characters.`;
  }
  if (/google|oauth|provider|redirect/i.test(lower)) {
    return 'Google sign-in could not be completed. Check the provider configuration and try again.';
  }
  if (/email change|already.*email|in use/i.test(lower)) {
    return 'That email is already in use. Try a different address.';
  }
  if (/anonymous|sign in first|not authenticated|session/i.test(lower)) {
    return 'Your session ended. Please sign in again.';
  }

  if (action === 'resend' || action === 'code') {
    return 'We could not send that code. Try again in a moment.';
  }
  if (mode === 'signup' && entry === 'email') {
    return 'We could not create that account. Check your details and try again.';
  }
  if (entry === 'demo') {
    return 'Incorrect demo username or password. Legacy demo accounts only.';
  }
  return 'Sign-in failed. Please check your details and try again.';
}
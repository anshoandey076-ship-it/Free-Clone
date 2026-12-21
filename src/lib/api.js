// Resolves backend API base URL cleanly across all targets:
// - Uses VITE_API_BASE_URL when explicitly set in .env or CI
// - Falls back to http://127.0.0.1:3002 when running locally in Tauri if VITE_API_BASE_URL isn't forced
// - Falls back to https://vibestream-audio-api.onrender.com in Capacitor Android builds
// - Uses relative `/api/...` during local Vite dev (`npm run dev`)

const DEFAULT_LOCAL_API = 'http://127.0.0.1:3002';
const DEFAULT_HOSTED_API = 'https://vibestream-audio-api.onrender.com';

function detectDefaultBase() {
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (envBase) return envBase.replace(/\/+$/, '');

  if (typeof window !== 'undefined') {
    const isTauri =
      Boolean(window.__TAURI_INTERNALS__) ||
      window.location.protocol === 'tauri:' ||
      window.location.hostname === 'tauri.localhost';
    const isCapacitor =
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.location.protocol === 'capacitor:';

    if (isTauri) {
      return DEFAULT_LOCAL_API;
    }
    if (isCapacitor) {
      return DEFAULT_HOSTED_API;
    }
  }

  return '';
}

export const API_BASE = detectDefaultBase();

export function apiUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}




// Resolves backend API base URL cleanly across all targets:
// - Uses VITE_API_BASE_URL when set (currently https://vibestream-audio-api.onrender.com)
// - Falls back to the hosted Render backend inside Tauri (Windows .exe) and Capacitor (Android .apk)
// - Uses relative `/api/...` during local web dev if VITE_API_BASE_URL is unset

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

    if (isTauri || isCapacitor) {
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

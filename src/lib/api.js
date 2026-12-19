// Resolves backend API base URL cleanly across all targets:
// - Web dev (`npm run dev`): empty string -> relative `/api/...` via Vite middleware
// - Windows desktop (Tauri `.exe`): `http://127.0.0.1:3002` (auto-started local Express server)
// - Android (Capacitor `.apk`): set `VITE_API_BASE_URL` in `.env` to your deployed Render/Railway URL

function detectDefaultBase() {
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (envBase) return envBase.replace(/\/+$/, '');

  if (typeof window !== 'undefined') {
    const isTauri =
      Boolean(window.__TAURI_INTERNALS__) ||
      window.location.protocol === 'tauri:' ||
      window.location.hostname === 'tauri.localhost';
    if (isTauri) {
      return 'http://127.0.0.1:3002';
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

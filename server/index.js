import express from 'express';
import cors from 'cors';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMusicApiMiddleware } from './musicApi.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || '0.0.0.0';

// Allow requests from Vite dev, Tauri desktop WebView, Capacitor Android WebView, and custom domains
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'HEAD', 'OPTIONS'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type'],
  })
);

// Basic security headers for API and optional static hosting
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

// Health check for Render / Railway / Tauri startup probe
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'vibestream-audio-api',
    version: '1.0.0',
    uptime: Math.round(process.uptime()),
  });
});

// Mount music search, home, artist, podcast, and audio-only streaming endpoints
// Handles: /api/home, /api/search, /api/artist, /api/podcasts, /api/podcast, /api/audio-info, /api/audio
app.use(createMusicApiMiddleware());

// Optional: serve built frontend when SERVE_STATIC=true
if (process.env.SERVE_STATIC === 'true') {
  const distDir = path.join(rootDir, 'dist');

  // Serve pre-compressed Brotli (.br) static assets when supported, then gzip fallback
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    const pathname = req.path;
    if (!/\.(js|css|svg|json)$/i.test(pathname)) return next();
    const accept = String(req.headers['accept-encoding'] || '');
    if (!/\bbr\b/i.test(accept)) return next();
    const safeRel = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    const brPath = path.join(distDir, `${safeRel}.br`);
    if (brPath.startsWith(distDir) && fs.existsSync(brPath)) {
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Vary', 'Accept-Encoding');
      if (pathname.endsWith('.js')) res.type('application/javascript; charset=utf-8');
      else if (pathname.endsWith('.css')) res.type('text/css; charset=utf-8');
      else if (pathname.endsWith('.svg')) res.type('image/svg+xml');
      else if (pathname.endsWith('.json')) res.type('application/json; charset=utf-8');
      return res.sendFile(brPath);
    }
    return next();
  });

  // Gzip compression fallback for uncompressed static assets
  app.use(compression());

  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    const pathname = req.path;
    if (pathname === '/' || pathname.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    } else if (/\.[a-f0-9]{8,}\.(js|css|woff2?|png|jpe?g|svg|webp|avif)$/i.test(pathname)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
    next();
  });
  app.use(express.static(distDir));
  // Express 5 safe SPA catch-all middleware
  app.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`[VibeStream Audio Server] Listening on http://${HOST}:${PORT}`);
  console.log(
    '  Endpoints: /health, /api/home, /api/search, /api/artist, /api/podcasts, /api/podcast, /api/audio-info, /api/audio'
  );
});

function shutdown() {
  console.log('[Catalyst Audio Server] Shutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

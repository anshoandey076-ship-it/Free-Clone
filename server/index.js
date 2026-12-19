import express from 'express';
import cors from 'cors';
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

// Health check for Render / Railway / Tauri startup probe
app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'vibestream-audio-api' });
});

// Mount YouTube Music search, home, artist, and audio-only streaming endpoints
// Handles: /api/home, /api/search, /api/artist, /api/audio-info, /api/audio
app.use(createMusicApiMiddleware());

// Optional: serve built frontend when SERVE_STATIC=true
if (process.env.SERVE_STATIC === 'true') {
  const distDir = path.join(rootDir, 'dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`[VibeStream Audio Server] Listening on http://${HOST}:${PORT}`);
  console.log('  Endpoints: /health, /api/home, /api/search, /api/artist, /api/audio-info, /api/audio');
});

function shutdown() {
  console.log('[VibeStream Audio Server] Shutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createMusicApiMiddleware } from './server/musicApi.js';

function brotliPrecompressPlugin() {
  const compressible = /\.(js|css|html|svg|json)$/i;
  return {
    name: 'brotli-gzip-precompress',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve('dist');
      if (!fs.existsSync(distDir)) return;
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.isFile() && compressible.test(entry.name)) {
            const raw = fs.readFileSync(full);
            if (raw.length < 1024) continue;
            fs.writeFileSync(`${full}.br`, zlib.brotliCompressSync(raw));
            fs.writeFileSync(`${full}.gz`, zlib.gzipSync(raw, { level: 9 }));
          }
        }
      };
      walk(distDir);
    },
  };
}

function musicApiPlugin() {
  const middleware = createMusicApiMiddleware();
  const noCacheHtml = (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath === '/' || urlPath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  };
  return {
    name: 'youtube-music-audio-api',
    configureServer(server) {
      server.middlewares.use(noCacheHtml);
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(noCacheHtml);
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_CDN_BASE || '/',
  plugins: [react(), tailwindcss(), musicApiPlugin(), ...(mode === 'native' ? [] : [brotliPrecompressPlugin()])],
  server: {
    port: 3001,
    strictPort: true,
  },
  preview: {
    port: 3001,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          icons: ['lucide-react'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
}));

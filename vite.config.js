import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createMusicApiMiddleware } from './server/musicApi.js';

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

export default defineConfig({
  plugins: [react(), tailwindcss(), musicApiPlugin()],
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
});

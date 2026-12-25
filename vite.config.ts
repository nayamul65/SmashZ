import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [],
      manifest: {
        name: 'SmashZ — Courtside Scoreboard',
        short_name: 'SmashZ',
        description: 'Mobile-first, offline-capable badminton tournament scoreboard.',
        theme_color: '#FFFFFF',
        background_color: '#FFFFFF',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff,woff2,svg,png}'],
      },
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});

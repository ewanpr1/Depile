/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// Chemin de base : "/" en local, "/<nom-du-dépôt>/" sur GitHub Pages (via BASE_PATH).
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  // Version affichée dans « À propos » : numéro + commit, pour savoir quelle version tourne sur le téléphone.
  define: {
    __APP_VERSION__: JSON.stringify(
      process.env.GITHUB_SHA
        ? `${pkg.version} (${process.env.GITHUB_SHA.slice(0, 7)})`
        : `${pkg.version} (local)`,
    ),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Dépile',
        short_name: 'Dépile',
        description: 'Ta ludothèque de jeux de société, hors ligne.',
        lang: 'fr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFF6E5',
        theme_color: '#1D1B4C',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // Jaquettes BGG (cf.geekdo-images.com) et autres images distantes.
            urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'jaquettes',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'proxy/src/**/*.test.ts'],
  },
});

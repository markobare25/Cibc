import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function disableClientWsWhenHmrOff(): Plugin {
  let wsDisabled = false;
  return {
    name: 'disable-client-ws-when-hmr-off',
    apply: 'serve',
    enforce: 'post',
    configResolved(config) {
      wsDisabled = config.server.hmr === false || config.server.ws === false;
    },
    transform(code, id) {
      if (!wsDisabled) return null;
      const cleanId = id.split('?')[0];
      if (
        cleanId.endsWith('/@vite/client') ||
        cleanId.endsWith('vite/dist/client/client.mjs') ||
        cleanId.endsWith('vite/dist/client/bundledDevClient.mjs')
      ) {
        if (code.includes('let wsTransport = createWebSocketModuleRunnerTransport(')) {
          return {
            code: code.replace(
              /let wsTransport = createWebSocketModuleRunnerTransport\(/g,
              'let wsTransport = (() => ({ connect: async () => {}, disconnect: async () => {}, send: () => {} }))('
            ),
            map: null,
          };
        }
      }
      return null;
    },
  };
}

export default defineConfig(() => {
  const disableHmr = process.env.DISABLE_HMR === 'true';
  return {
    plugins: [
      react(),
      tailwindcss(),
      disableClientWsWhenHmrOff(),
      VitePWA({
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        filename: 'sw.js',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'CIBCMARKETS - CFD & Forex Trading',
          short_name: 'CIBCMARKETS',
          description:
            'Institutional-grade CFD and Forex trading platform with real-time markets, charting, copy trading, and multi-asset accounts.',
          theme_color: '#A81932',
          background_color: '#F8F9FA',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/?source=pwa',
          scope: '/',
          categories: ['finance', 'business'],
          related_applications: [
            {
              platform: 'webapp',
              url: '/manifest.json',
            },
          ],
          prefer_related_applications: false,
          shortcuts: [
            {
              name: 'Live Markets & Trade',
              short_name: 'Trade',
              url: '/?source=pwa&dest=trade',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'My Accounts & Wallets',
              short_name: 'Accounts',
              url: '/?source=pwa&dest=accounts',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          screenshots: [
            {
              src: '/assets/app-previews/accounts.jpg',
              type: 'image/jpeg',
              form_factor: 'narrow',
              label: 'Accounts Dashboard and Live Equity',
            },
            {
              src: '/assets/aistudio/Screenshot_20261206_224638_Chrome_f8ab13db.jpg',
              type: 'image/jpeg',
              form_factor: 'narrow',
              label: 'Live CFD and Forex Watchlist',
            },
          ],
        } as any,
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//, /\/app\.apk$/],
          runtimeCaching: [
            {
              urlPattern: /\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: !disableHmr,
      ws: disableHmr ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: disableHmr ? null : {},
    },
  };
});

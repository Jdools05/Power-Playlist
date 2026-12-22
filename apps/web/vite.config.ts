import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      
      includeAssets: [
        'favicon.svg',
        'favicon.ico',
        'robots.txt',
        'config.js', // Include runtime config
        'pwa-180x180.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      
      workbox: {
        // Do not let the SPA fallback intercept API routes
        navigateFallbackDenylist: [/^\/api\//],
        globIgnores: ['**/*.map'],
        
        // ✅ Force new SW to activate immediately
        skipWaiting: true,
        clientsClaim: true,
        
        // Don't cache config.js - always fetch it fresh
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\/config\.js$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'config-cache',
              networkTimeoutSeconds: 1,
            },
          },
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-cache',
            },
          },
        ],
      },
      
      manifest: {
        name: 'Power Playlist',
        short_name: 'PowerPlaylist',
        description: 'Offline-first playlist manager for exercise classes',
        theme_color: '#c73d22',
        background_color: '#f6f4ef',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'pwa-180x180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
        ],
        screenshots: [
          {
            src: 'screenshot-wide.png',
            sizes: '640x360',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Desktop Power Playlist',
          },
          {
            src: 'screenshot-mobile.png',
            sizes: '360x480',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Mobile Power Playlist',
          },
        ],
      },
    }),
  ],

  build: {
    sourcemap: true,
  },

  server: {
    host: true,
    allowedHosts: ['dev-ubuntu.taile4e2f7.ts.net'],
  },

  envDir: '../../',
})

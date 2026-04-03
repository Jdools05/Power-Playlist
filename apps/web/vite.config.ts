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
      ],
      
      workbox: {
        // 🚫 Do not let the SPA fallback intercept API routes
        navigateFallbackDenylist: [/^\/api\//],
        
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
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'pwa-180x180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        screenshots: [
          {
            src: 'screenshot-wide.svg',
            sizes: '1280x720',
            type: 'image/svg+xml',
            form_factor: 'wide',
            label: 'Desktop Power Playlist',
          },
          {
            src: 'screenshot-mobile.svg',
            sizes: '540x720',
            type: 'image/svg+xml',
            form_factor: 'narrow',
            label: 'Mobile Power Playlist',
          },
        ],
      },
    }),
  ],

  server: {
    host: true,
    allowedHosts: ['dev-ubuntu.taile4e2f7.ts.net'],
  },

  envDir: '../../',
})

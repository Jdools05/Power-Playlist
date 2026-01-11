import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      workbox: {
        navigateFallbackDenylist: [/^\/api\//]
      },
      registerType: 'autoUpdate', // automatically update service worker
      includeAssets: ['favicon.svg', 'favicon.ico', 'robots.txt'], // optional assets
      manifest: {
        name: 'Power Playlist',           // full name of your app
        short_name: 'PowerPlaylist',      // short name for home screen
        description: 'Offline-first playlist manager for exercise classes',
        theme_color: '#ffffff',           // your app theme color
        background_color: '#ffffff',      // background for splash screen
        display: 'standalone',            // makes it feel like a native app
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


import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: {
    'process.env.VITE_API_BASE_URL': JSON.stringify(process.env.VITE_API_BASE_URL || '')
  },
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
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    allowedHosts: ['dev-ubuntu.taile4e2f7.ts.net'],
  },
})


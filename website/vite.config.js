import { marketing } from '../shared/marketing/vite.mjs';
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [marketing(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['arionschool.svg'],
      manifest: {
        name: 'ArionSchool ERP',
        short_name: 'ArionSchool ERP',
        description: 'School management for students, staff, families and school leaders',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        orientation: 'portrait',
        icons: [{ src: '/arionschool.svg', sizes: 'any', type: 'image/svg+xml' }]
      },
      workbox: {
        navigateFallback: null,
        globPatterns: ['**/*.{js,css,ico,png,svg,jpg,jpeg,webp}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  server: { proxy: { '/api': 'http://localhost:5000' }, fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../shared', import.meta.url))] } },
  resolve: {
    dedupe: ['react', 'react-dom', 'react-icons'],
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})

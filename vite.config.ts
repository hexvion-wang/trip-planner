import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages 網址是 https://<帳號>.github.io/trip-planner/，所以 base 要設成 repo 名稱
export default defineConfig({
  base: '/trip-planner/',
  // 開發伺服器只給這台電腦連，不開放給區網或外部
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'photos/*.webp'],
      manifest: {
        name: '旅行手帖',
        short_name: '旅行',
        description: '多人共編的旅遊行程',
        lang: 'zh-Hant-TW',
        theme_color: '#07070a',
        background_color: '#07070a',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
})

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const native = mode === 'android'

  return {
    plugins: [
      vue(),
      tailwindcss(),
      ...(native ? [nativeHtml()] : [VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: {
          name: 'Zapp',
          short_name: 'Zapp',
          lang: 'es',
          description: 'Conectá con profesionales cerca tuyo',
          theme_color: '#FEBD00',
          background_color: '#F9EFE5',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          icons: [
            { src: '/icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          cleanupOutdatedCaches: true
        }
      })])
    ],
    server: {
      allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app']
    },
    build: {
      assetsInlineLimit: 0
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    }
  }
})

function nativeHtml() {
  return {
    name: 'zapp-native-html',
    transformIndexHtml(html: string) {
      return html.replace('viewport-fit=cover', 'viewport-fit=auto')
    }
  }
}

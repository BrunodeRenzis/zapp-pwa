import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  // `vite build --mode android` genera el build para la app nativa (Capacitor).
  // El resto de los modos (dev, build normal) siguen siendo la PWA de siempre.
  const native = mode === 'android'

  return {
    plugins: [
      vue(),
      tailwindcss(),
      // En la app nativa los archivos viajan dentro del APK: el service worker sobra
      ...(native ? [nativeHtml()] : [VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'icons/*.png'],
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
      // Permite exponer el dev server por túneles (ngrok) para probar MercadoPago.
      allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app']
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    }
  }
})

// Solo build nativo: el WebView de Android ya respeta la barra de estado con
// `viewport-fit=auto` (el contenido no queda debajo), así que no hace falta tocar
// los layouts de la app para los márgenes seguros.
function nativeHtml() {
  return {
    name: 'zapp-native-html',
    transformIndexHtml(html: string) {
      return html.replace('viewport-fit=cover', 'viewport-fit=auto')
    }
  }
}

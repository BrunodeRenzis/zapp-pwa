import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { initNative } from './lib/native'
import { initPwaInstall } from './shared/composables/usePwaInstall'

// En desarrollo, con la extensión Vue DevTools abierta, Pinia escribe en la consola cada store que
// se crea ('🍍 "jobs" store installed 🆕'). Pinia manda esos avisos a __VUE_DEVTOOLS_TOAST__ si
// existe: con una función vacía no aparecen. En producción esa parte de Pinia no se incluye.
if (import.meta.env.DEV) {
  const w = window as unknown as { __VUE_DEVTOOLS_TOAST__?: (message: string, type?: string) => void }
  w.__VUE_DEVTOOLS_TOAST__ ??= () => {}
}

// Antes de montar: el navegador puede avisar enseguida que la app se puede instalar
initPwaInstall()

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')

// Solo hace algo dentro de la app nativa (links de retorno, etc.)
initNative(router)

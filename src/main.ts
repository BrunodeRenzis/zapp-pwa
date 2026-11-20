import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import './iconos.css'
import App from './App.vue'
import router from './router'
import { initNative } from './lib/native'
import { initPwaInstall } from './shared/composables/usePwaInstall'

if (import.meta.env.DEV) {
  const w = window as unknown as { __VUE_DEVTOOLS_TOAST__?: (message: string, type?: string) => void }
  w.__VUE_DEVTOOLS_TOAST__ ??= () => {}
}

initPwaInstall()

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')

initNative(router)

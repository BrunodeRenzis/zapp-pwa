import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { initNative } from './lib/native'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')

// Solo hace algo dentro de la app nativa (links de retorno, etc.)
initNative(router)

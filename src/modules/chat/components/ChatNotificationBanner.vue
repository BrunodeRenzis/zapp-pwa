<script setup lang="ts">
import { watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useChatNotifications } from '@/modules/chat/composables/useChatNotifications'
import AppIcon from '@/shared/components/AppIcon.vue'

// Aviso emergente cuando llega el primer mensaje de una conversación (una sola
// vez por conversación hasta que se entre al chat). Se va solo a los 6 segundos.
const props = defineProps<{ base: '/client' | '/professional' }>()

const router = useRouter()
const { banner, dismissBanner } = useChatNotifications()

// immediate: el layout se vuelve a montar al cambiar de sección y el aviso
// pendiente tiene que seguir cerrándose solo
let timer: ReturnType<typeof setTimeout> | undefined
watch(banner, value => {
  clearTimeout(timer)
  if (value) timer = setTimeout(dismissBanner, 6000)
}, { immediate: true })
onUnmounted(() => clearTimeout(timer))

function open() {
  if (!banner.value) return
  router.push(`${props.base}/chat/${banner.value.conversationId}`)
  dismissBanner()
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 -translate-y-3"
      leave-active-class="transition duration-200 ease-in"
      leave-to-class="opacity-0 -translate-y-3"
    >
      <div v-if="banner" class="fixed inset-x-0 top-[76px] z-40 w-full max-w-md mx-auto px-3 pointer-events-none">
        <div
          class="pointer-events-auto flex items-center gap-3 bg-white rounded-xl border border-azul-gris/10 shadow-lg px-3 py-2.5"
          role="status"
        >
          <button type="button" class="flex items-center gap-3 flex-1 min-w-0 text-left" @click="open">
            <span class="w-9 h-9 rounded-full bg-terracota/15 text-terracota flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
              <img v-if="banner.avatarUrl" :src="banner.avatarUrl" class="w-full h-full object-cover" alt="" />
              <template v-else>{{ banner.name.charAt(0).toUpperCase() }}</template>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-sm font-semibold text-dark truncate">{{ banner.name }} te escribió</span>
              <span class="block text-xs text-azul-medio truncate">"{{ banner.lastBody }}"</span>
            </span>
            <span class="shrink-0 text-xs font-semibold text-azul-acero">Ver</span>
          </button>
          <button
            type="button"
            class="shrink-0 w-7 h-7 -mr-1 rounded-button flex items-center justify-center text-azul-medio hover:bg-azul-acero/10"
            aria-label="Cerrar aviso"
            @click="dismissBanner"
          >
            <AppIcon name="x" :size="15" />
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

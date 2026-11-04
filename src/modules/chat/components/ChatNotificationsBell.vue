<script setup lang="ts">
import { ref, computed, watch, onMounted, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { onClickOutside, onKeyStroke } from '@vueuse/core'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useChatNotifications } from '@/modules/chat/composables/useChatNotifications'
import { useAppNotices, type AppNotice } from '@/shared/composables/useAppNotices'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { timeAgoShort } from '@/shared/utils/formatters'
import type { IconName } from '@/shared/utils/icons'
import AppIcon from '@/shared/components/AppIcon.vue'
import ChatNotificationBanner from './ChatNotificationBanner.vue'

// Campana de la barra de arriba: las conversaciones con mensajes nuevos y los
// avisos de Zapp (denuncia resuelta, retiro transferido, etc.). Al tocarla,
// la lista; los avisos quedan vistos al abrirla y se borran con la X. También
// mantiene todo al día (tiempo real sobre messages y notification_queue) y
// muestra el aviso emergente del chat. Va en ClientLayout y ProfessionalLayout.
const props = defineProps<{ base: '/client' | '/professional' }>()

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const { items, count: chatCount, refresh: refreshChat, setActiveConversation } = useChatNotifications()
const { notices, unreadCount: noticeCount, refresh: refreshNotices, markRead, dismiss } = useAppNotices()

function refresh() {
  return Promise.all([refreshChat(auth.user?.id), refreshNotices(auth.user?.id)])
}
onMounted(refresh)
useLiveRefresh(
  () => [
    { table: 'messages' },
    ...(auth.user?.id ? [{ table: 'notification_queue' as const, filter: `user_id=eq.${auth.user.id}` }] : [])
  ],
  refresh
)

// El chat que está abierto no cuenta como notificación (se está leyendo)
watch(
  () => (String(route.name ?? '').endsWith('-chat') ? (route.params.conversationId as string) || null : null),
  id => setActiveConversation(id),
  { immediate: true }
)

const open = ref(false)
const panelId = useId()
const wrapper = ref<HTMLElement | null>(null)
onClickOutside(wrapper, () => { open.value = false })
onKeyStroke('Escape', () => { open.value = false })
// Al cambiar de pantalla se cierra
watch(() => route.fullPath, () => { open.value = false })

// Avisos que no había visto: mantienen el punto mientras la lista está abierta,
// aunque ya queden marcados como vistos
const freshIds = ref(new Set<string>())
watch(
  [open, notices],
  ([isOpen]) => {
    if (!isOpen) { freshIds.value = new Set(); return }
    const unread = notices.value.filter(n => !n.read_at).map(n => n.id)
    if (!unread.length) return
    freshIds.value = new Set([...freshIds.value, ...unread])
    markRead(unread)
  }
)

const count = computed(() => chatCount.value + noticeCount.value)
const badge = computed(() => (count.value > 9 ? '9+' : String(count.value)))
const label = computed(() =>
  count.value
    ? `Notificaciones: ${count.value} sin ver`
    : 'Notificaciones'
)

// Ícono según el tipo de aviso (notification_queue.type)
const NOTICE_ICONS: Record<string, IconName> = {
  report_resolved: 'shield',
  new_quote: 'clipboard-list',
  inactivity: 'heart'
}
function noticeIcon(n: AppNotice): IconName {
  // Los avisos de retiros son 'general' (supabase/sql/16)
  if (n.type === 'general' && /retiro/i.test(n.title)) return 'wallet'
  return NOTICE_ICONS[n.type] ?? 'info'
}

function go(conversationId?: string) {
  open.value = false
  router.push(conversationId ? `${props.base}/chat/${conversationId}` : `${props.base}/chat`)
}
</script>

<template>
  <div ref="wrapper" class="relative">
    <button
      type="button"
      class="relative flex items-center active:scale-90 transition-transform"
      :aria-label="label"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span
        v-if="count"
        class="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-amarillo text-dark text-[11px] font-bold leading-none flex items-center justify-center ring-2 ring-azul-acero"
        aria-hidden="true"
      >
        {{ badge }}
      </span>
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-100 ease-in"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-if="open"
        :id="panelId"
        class="absolute right-0 top-full mt-3 w-[min(20rem,calc(100vw-2rem))] bg-white text-dark rounded-xl border border-azul-gris/10 shadow-lg overflow-hidden z-40"
        role="region"
        aria-label="Notificaciones"
      >
        <p class="px-4 py-3 text-sm font-bold border-b border-azul-gris/10">Notificaciones</p>

        <div v-if="!items.length && !notices.length" class="px-6 py-6 text-center">
          <span class="w-11 h-11 mx-auto mb-2 rounded-full bg-azul-acero/10 text-azul-acero flex items-center justify-center">
            <AppIcon name="message" :size="20" />
          </span>
          <p class="text-sm text-azul-medio">No tenés notificaciones nuevas.</p>
        </div>

        <div v-else class="max-h-96 overflow-y-auto">
          <ul v-if="items.length" class="divide-y divide-azul-gris/10">
            <li v-for="n in items" :key="n.conversationId">
              <button
                type="button"
                class="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-crema/60 transition-colors"
                @click="go(n.conversationId)"
              >
                <span class="w-9 h-9 rounded-full bg-terracota/15 text-terracota flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
                  <img v-if="n.avatarUrl" :src="n.avatarUrl" class="w-full h-full object-cover" alt="" />
                  <template v-else>{{ n.name.charAt(0).toUpperCase() }}</template>
                </span>
                <span class="flex-1 min-w-0">
                  <span class="block text-sm leading-snug">
                    <span class="font-semibold">{{ n.name }}</span> te escribió
                    <span class="text-azul-medio"> · {{ timeAgoShort(n.lastAt) }}</span>
                  </span>
                  <span class="block text-xs text-azul-medio">
                    {{ n.unread }} mensaje{{ n.unread === 1 ? '' : 's' }} nuevo{{ n.unread === 1 ? '' : 's' }}
                  </span>
                  <span v-if="n.jobTitle" class="block text-xs text-azul-acero truncate mt-0.5">{{ n.jobTitle }}</span>
                </span>
                <span class="w-2 h-2 rounded-full bg-terracota mt-1.5 shrink-0" aria-hidden="true" />
              </button>
            </li>
          </ul>

          <template v-if="notices.length">
            <p
              class="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-azul-medio"
              :class="{ 'border-t border-azul-gris/10': items.length }"
            >
              Avisos de Zapp
            </p>
            <ul class="divide-y divide-azul-gris/10">
              <li v-for="n in notices" :key="n.id" class="flex items-start gap-3 pl-4 pr-2 py-3">
                <!-- El punto de "nuevo" va sobre el ícono: a la derecha está la X -->
                <span class="relative w-9 h-9 rounded-full bg-azul-acero/10 text-azul-acero flex items-center justify-center shrink-0">
                  <AppIcon :name="noticeIcon(n)" :size="18" />
                  <template v-if="freshIds.has(n.id)">
                    <span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-terracota ring-2 ring-white" aria-hidden="true" />
                    <span class="sr-only">Nuevo</span>
                  </template>
                </span>
                <span class="flex-1 min-w-0">
                  <span class="block text-sm leading-snug">
                    <span class="font-semibold">{{ n.title }}</span>
                    <span class="text-azul-medio"> · {{ timeAgoShort(n.created_at) }}</span>
                  </span>
                  <span class="block text-xs text-azul-medio leading-relaxed mt-0.5 whitespace-pre-line">{{ n.message }}</span>
                </span>
                <button
                  type="button"
                  class="w-7 h-7 -mt-0.5 rounded-full flex items-center justify-center text-azul-medio/70 hover:text-dark hover:bg-crema/80 transition-colors shrink-0"
                  :aria-label="`Borrar el aviso «${n.title}»`"
                  @click="dismiss(n.id)"
                >
                  <AppIcon name="x" :size="14" />
                </button>
              </li>
            </ul>
          </template>
        </div>

        <button
          type="button"
          class="w-full px-4 py-2.5 text-xs font-semibold text-azul-acero border-t border-azul-gris/10 hover:bg-crema/60 transition-colors"
          @click="go()"
        >
          Ver todos los chats
        </button>
      </div>
    </Transition>

    <ChatNotificationBanner :base="base" />
  </div>
</template>

<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import { ref, watch, nextTick, computed } from 'vue'
import type { Conversation, Message } from '@/types/database'
import { formatCurrency, formatDayLabel } from '@/shared/utils/formatters'
import { otherParty, isReadOnly } from '@/modules/chat/utils'
import MessageBubble from './MessageBubble.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'
import BrandPattern from '@/shared/components/BrandPattern.vue'
import { LIMITS } from '@/shared/utils/validation'

const props = defineProps<{
  conversation: Conversation
  messages: Message[]
  loading: boolean
  userId: string
  agreedAmount?: number | null
}>()

const emit = defineEmits<{ send: [body: string]; back: []; continue: [] }>()

const input = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)
const scroller = ref<HTMLDivElement | null>(null)

const other = computed(() => otherParty(props.conversation, props.userId))
const otherIsPro = computed(() => props.conversation.professional_id !== props.userId)
const job = computed(() => props.conversation.job)
const readOnly = computed(() => isReadOnly(props.conversation))

const AMOUNT_NOTES: Record<string, string> = { accepted: 'a pagar', in_progress: 'en garantía', completed: 'pagado' }
const amountNote = computed(() => AMOUNT_NOTES[job.value?.status ?? ''] ?? '')

// Mensajes con un separador cada vez que cambia el día ("Hoy", "Ayer", "12 de octubre")
type Item = { type: 'day'; key: string; label: string } | { type: 'msg'; key: string; msg: Message }
const items = computed<Item[]>(() => {
  const out: Item[] = []
  let lastDay = ''
  for (const m of props.messages) {
    const day = new Date(m.created_at).toDateString()
    if (day !== lastDay) {
      out.push({ type: 'day', key: `d-${day}`, label: formatDayLabel(m.created_at) })
      lastDay = day
    }
    out.push({ type: 'msg', key: m.id, msg: m })
  }
  return out
})

// Siempre se ve el último mensaje: al abrir (de golpe) y al llegar uno (suave)
async function scrollToBottom(smooth: boolean) {
  await nextTick()
  const el = scroller.value
  if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
}
watch(() => props.loading, (l) => { if (!l) scrollToBottom(false) })
watch(() => props.messages.length, () => scrollToBottom(true))

// El campo crece con el texto (hasta ~5 líneas). El alto suma el borde: con
// box-sizing border-box, usar solo scrollHeight deja 2px de menos y aparece
// una barra de desplazamiento. La barra solo se muestra pasado el máximo.
const MAX_INPUT_HEIGHT = 120
function autoGrow() {
  const el = textarea.value
  if (!el) return
  el.style.height = 'auto'
  const border = el.offsetHeight - el.clientHeight
  const needed = el.scrollHeight + border
  el.style.height = `${Math.min(needed, MAX_INPUT_HEIGHT)}px`
  el.style.overflowY = needed > MAX_INPUT_HEIGHT ? 'auto' : 'hidden'
}

function send() {
  const body = input.value.trim()
  if (!body || readOnly.value) return
  emit('send', body)
  input.value = ''
  nextTick(autoGrow)
}
</script>

<template>
  <div class="flex flex-col h-full bg-crema">
    <!-- Cabecera: con quién hablo -->
    <div class="flex items-center gap-3 px-3 py-2.5 bg-white border-b border-azul-medio/15 shrink-0">
      <button
        type="button"
        class="w-9 h-9 rounded-button flex items-center justify-center text-azul-acero hover:bg-azul-acero/10 active:scale-90 transition-all shrink-0"
        aria-label="Volver a las conversaciones"
        @click="emit('back')"
      >
        <AppIcon name="arrow-left" :size="20" />
      </button>
      <div class="w-10 h-10 rounded-full bg-terracota/15 text-terracota flex items-center justify-center font-bold overflow-hidden shrink-0">
        <img v-if="other?.avatar_url" :src="other.avatar_url" class="w-full h-full object-cover" alt="" />
        <template v-else>{{ other?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
      </div>
      <div class="min-w-0">
        <h1 class="font-semibold text-dark text-[15px] leading-tight truncate" style="font-family: var(--font-sans)">{{ other?.full_name }}</h1>
        <p class="text-xs text-azul-medio leading-tight truncate">
          {{ otherIsPro ? (other?.professional_title || 'Profesional') : 'Cliente' }}
        </p>
      </div>
    </div>

    <!-- Franja del trabajo: de qué se habla, cuánto se acordó y acceso al detalle -->
    <button
      v-if="job"
      type="button"
      class="flex items-center gap-2.5 px-4 py-2 text-left text-[13px] shrink-0 transition-colors"
      :class="readOnly ? 'bg-red-500/10 text-red-700' : 'bg-azul-acero/10 text-azul-acero hover:bg-azul-acero/15'"
      @click="emit('continue')"
    >
      <CategoryIcon :name="job.category?.name" :size="18" />
      <span class="flex-1 min-w-0">
        <span class="block font-semibold truncate">{{ job.title }}</span>
        <span v-if="readOnly" class="block text-xs">Trabajo cancelado</span>
        <span v-else-if="agreedAmount" class="block text-xs">{{ formatCurrency(agreedAmount) }} {{ amountNote }}</span>
      </span>
      <span class="shrink-0 inline-flex items-center gap-0.5 font-semibold whitespace-nowrap">Ver trabajo <AppIcon name="chevron-right" :size="14" /></span>
    </button>

    <!-- Mensajes, sobre la trama de la marca (queda quieta al scrollear) -->
    <div class="relative flex-1 min-h-0">
      <BrandPattern class="text-azul-acero opacity-[0.08]" />
      <div ref="scroller" role="log" aria-label="Mensajes" class="relative h-full overflow-y-auto px-4 py-3 flex flex-col gap-2">
        <AppSpinner v-if="loading" class="py-8" />
        <AppEmptyState
          v-else-if="!messages.length"
          class="m-auto"
          icon="message"
          title="Todavía no hay mensajes"
          :text="`Escribile a ${other?.full_name?.split(' ')[0] ?? 'la otra persona'} para coordinar los detalles del trabajo.`"
          compact
        />
        <template v-else>
          <template v-for="item in items" :key="item.key">
            <span
              v-if="item.type === 'day'"
              class="self-center text-[11px] font-medium text-azul-medio bg-white border border-azul-medio/15 rounded-full px-3 py-0.5 my-1"
            >
              {{ item.label }}
            </span>
            <MessageBubble v-else :message="item.msg" :mine="item.msg.sender_id === userId" />
          </template>
        </template>
      </div>
    </div>

    <!-- Trabajo cancelado: solo lectura -->
    <div
      v-if="readOnly"
      class="flex items-center justify-center gap-2 px-4 py-3 bg-white border-t border-azul-medio/15 text-sm text-azul-medio-dark shrink-0"
    >
      <AppIcon name="lock" :size="16" />
      Este trabajo fue cancelado. El chat queda solo para leer.
    </div>

    <!-- Escribir -->
    <div v-else class="px-3 py-2.5 bg-white border-t border-azul-medio/15 shrink-0">
      <div class="flex items-end gap-2">
        <textarea
          ref="textarea"
          v-model="input"
          rows="1"
          placeholder="Escribí un mensaje…"
          :maxlength="LIMITS.chatMessage"
          aria-label="Mensaje"
          class="flex-1 rounded-3xl border border-azul-medio/25 bg-crema/40 px-4 py-2.5 text-sm text-dark placeholder:text-azul-medio/70 focus:outline-none focus:ring-2 focus:ring-azul-acero focus:border-transparent resize-none overflow-y-hidden max-h-[120px]"
          @input="autoGrow"
          @keydown.enter.exact.prevent="send"
        />
        <button
          type="button"
          :disabled="!input.trim()"
          aria-label="Enviar mensaje"
          class="w-10 h-10 rounded-button bg-azul-acero hover:bg-azul-acero-dark text-white flex items-center justify-center shrink-0 disabled:opacity-40 transition-all active:scale-95"
          @click="send"
        >
          <AppIcon name="send" :size="18" />
        </button>
      </div>
    </div>
  </div>
</template>

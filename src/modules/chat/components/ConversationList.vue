<script setup lang="ts">
import type { Conversation } from '@/types/database'
import { formatChatTime } from '@/shared/utils/formatters'
import { TONE_SOFT } from '@/shared/utils/tones'
import { CHAT_JOB_STATUS, otherParty } from '@/modules/chat/utils'
import AppIcon from '@/shared/components/AppIcon.vue'

// Lista de conversaciones. Cada fila:
//   quién ··············· estado del trabajo · hora
//   qué se dijo (en negrita si hay sin leer) ··· contador
//   de qué trabajo (título en azul)
defineProps<{
  conversations: Conversation[]
  selectedId?: string
  userId: string
}>()

defineEmits<{ select: [conv: Conversation] }>()
</script>

<template>
  <div v-if="!conversations.length" class="flex flex-col items-center text-center px-8 py-16">
    <span class="w-14 h-14 rounded-full bg-azul-acero/10 text-azul-acero flex items-center justify-center mb-3">
      <AppIcon name="message" :size="26" />
    </span>
    <p class="text-sm font-semibold text-dark">Todavía no tenés conversaciones</p>
    <p class="text-xs text-azul-medio mt-1 leading-relaxed">
      Cuando se confirme el pago de un trabajo, vas a poder coordinar los detalles acá.
    </p>
  </div>

  <ul v-else class="divide-y divide-azul-medio/10">
    <li v-for="conv in conversations" :key="conv.id">
      <button
        type="button"
        class="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
        :class="selectedId === conv.id ? 'bg-amarillo/10' : 'hover:bg-crema/60'"
        @click="$emit('select', conv)"
      >
        <div class="w-11 h-11 rounded-full bg-terracota/15 text-terracota flex items-center justify-center font-bold overflow-hidden shrink-0">
          <img v-if="otherParty(conv, userId)?.avatar_url" :src="otherParty(conv, userId)!.avatar_url!" class="w-full h-full object-cover" alt="" />
          <template v-else>{{ otherParty(conv, userId)?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
        </div>

        <div class="flex-1 min-w-0">
          <!-- Quién · a la derecha, estado del trabajo y hora -->
          <div class="flex items-center gap-2">
            <p class="flex-1 min-w-0 text-sm text-dark truncate" :class="conv.unread_count ? 'font-bold' : 'font-semibold'">
              {{ otherParty(conv, userId)?.full_name }}
            </p>
            <span
              v-if="conv.job && CHAT_JOB_STATUS[conv.job.status]"
              class="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
              :class="TONE_SOFT[CHAT_JOB_STATUS[conv.job.status].tone]"
            >
              {{ CHAT_JOB_STATUS[conv.job.status].label }}
            </span>
            <span class="shrink-0 text-[11px]" :class="conv.unread_count ? 'text-azul-acero font-semibold' : 'text-azul-medio'">
              {{ formatChatTime(conv.last_message?.created_at ?? conv.created_at) }}
            </span>
          </div>

          <!-- Qué se dijo · a la derecha, mensajes sin leer -->
          <div class="flex items-center gap-2 mt-0.5">
            <p class="flex-1 min-w-0 text-[13px] truncate" :class="conv.unread_count ? 'text-dark font-semibold' : 'text-azul-medio'">
              <template v-if="conv.last_message">
                <template v-if="conv.last_message.sender_id === userId">
                  <AppIcon
                    :name="conv.last_message.is_read ? 'checks' : 'check'"
                    :size="13"
                    class="inline -mt-0.5"
                    :class="conv.last_message.is_read ? 'text-azul-acero' : ''"
                  />
                  Vos:
                </template>
                {{ conv.last_message.body }}
              </template>
              <span v-else class="italic">Todavía no hay mensajes</span>
            </p>
            <span
              v-if="conv.unread_count"
              class="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-azul-acero text-white text-[11px] font-bold flex items-center justify-center"
            >
              {{ conv.unread_count > 99 ? '99+' : conv.unread_count }}
              <span class="sr-only">sin leer</span>
            </span>
          </div>

          <!-- De qué trabajo -->
          <p v-if="conv.job" class="text-xs font-semibold text-azul-acero truncate mt-0.5">{{ conv.job.title }}</p>
        </div>
      </button>
    </li>
  </ul>
</template>

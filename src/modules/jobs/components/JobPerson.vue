<script setup lang="ts">
import { formatCurrency } from '@/shared/utils/formatters'
import type { IconName } from '@/shared/utils/icons'
import type { JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import AppIcon from '@/shared/components/AppIcon.vue'

// Con quién es el trabajo (el profesional para el cliente, el cliente para el
// profesional) y, a la derecha, el monto con una nota ("En garantía", etc.).

defineProps<{
  person: JobPersonInfo
  amount?: number | null
  amountNote?: string
  amountNoteIcon?: IconName
}>()
</script>

<template>
  <div class="flex items-center gap-3">
    <div class="w-9 h-9 rounded-full bg-terracota/15 text-terracota flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
      <img v-if="person.avatarUrl" :src="person.avatarUrl" class="w-full h-full object-cover" alt="" />
      <template v-else>{{ person.name.charAt(0).toUpperCase() }}</template>
    </div>
    <div class="flex-1 min-w-0">
      <p class="text-sm font-semibold text-dark truncate">{{ person.name }}</p>
      <p class="text-xs text-azul-medio">
        <template v-if="person.ratingCount">
          <AppIcon name="star" :size="12" filled class="inline-block text-amarillo align-[-1px]" /> {{ Number(person.rating ?? 0).toFixed(1) }} ·
        </template>
        {{ person.role }}
      </p>
    </div>
    <!-- Acción junto a la persona (ej. botón de chat) -->
    <slot name="action" />
    <div v-if="amount != null" class="text-right shrink-0">
      <p class="text-sm font-bold text-dark">{{ formatCurrency(amount) }}</p>
      <p v-if="amountNote" class="text-[11px] text-azul-medio inline-flex items-center gap-1">
        <AppIcon v-if="amountNoteIcon" :name="amountNoteIcon" :size="12" />
        {{ amountNote }}
      </p>
    </div>
  </div>
</template>

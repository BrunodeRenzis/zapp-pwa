<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { TONE_SOFT, type Tone } from '@/shared/utils/tones'
import AppIcon from './AppIcon.vue'

withDefaults(defineProps<{
  to?: RouteLocationRaw
  title: string
  subtitle?: string
  tone?: Tone
}>(), {
  tone: 'azul'
})

defineEmits<{ click: [] }>()
</script>

<template>
  <component
    :is="to ? RouterLink : 'button'"
    :to="to"
    :type="to ? undefined : 'button'"
    class="w-full text-left flex items-center gap-3 px-4 py-3 transition-colors hover:bg-azul-acero/5 active:bg-azul-acero/10"
    @click="$emit('click')"
  >
    <span class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" :class="TONE_SOFT[tone]">
      <slot name="icon" />
    </span>
    <span class="flex-1 min-w-0">
      <span class="flex items-center gap-1.5 text-sm font-semibold text-dark">{{ title }}<slot name="badge" /></span>
      <span v-if="subtitle" class="block text-xs text-azul-medio mt-0.5">{{ subtitle }}</span>
    </span>
    <AppIcon name="chevron-right" :size="18" class="text-azul-medio/50" />
  </component>
</template>

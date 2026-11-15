<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '@/shared/utils/icons'

const props = withDefaults(defineProps<{ name: IconName; size?: number; filled?: boolean; label?: string }>(), { size: 16 })

const SIZES: Record<number, string> = {
  10: 'size-[10px]',
  11: 'size-[11px]',
  12: 'size-[12px]',
  13: 'size-[13px]',
  14: 'size-[14px]',
  15: 'size-[15px]',
  16: 'size-[16px]',
  18: 'size-[18px]',
  20: 'size-[20px]',
  22: 'size-[22px]',
  24: 'size-[24px]',
  26: 'size-[26px]',
  28: 'size-[28px]',
  30: 'size-[30px]',
  32: 'size-[32px]',
  40: 'size-[40px]',
  44: 'size-[44px]',
  48: 'size-[48px]'
}

const classes = computed(() => [
  'icono',
  `icono-${props.name}${props.filled ? '-relleno' : ''}`,
  SIZES[props.size] ?? SIZES[16]
])
</script>

<template>
  <span v-if="label" role="img" :aria-label="label" :class="classes" />
  <span v-else aria-hidden="true" :class="classes" />
</template>

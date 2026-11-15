<script setup lang="ts">
import { computed } from 'vue'
import { ICONS, type IconName } from '@/shared/utils/icons'

const props = withDefaults(defineProps<{ name: IconName; size?: number; filled?: boolean }>(), { size: 16 })

const markup = computed(() => ICONS[props.name])
</script>

<template>
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="shrink-0"
    v-html="markup"
  />
</template>

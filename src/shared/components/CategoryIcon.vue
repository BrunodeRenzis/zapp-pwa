<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import type { IconName } from '@/shared/utils/icons'

const props = withDefaults(defineProps<{
  name?: string | null
  size?: number
}>(), {
  size: 14
})

const RUBROS = ['albanil', 'carpintero', 'electricista', 'gasista', 'pintor', 'plomero', 'cerrajero', 'jardinero', 'herrero', 'aire', 'fumigador', 'techista', 'todos', 'generico'] as const

const ROOTS: [string, (typeof RUBROS)[number]][] = [
  ['alban', 'albanil'],
  ['carpint', 'carpintero'],
  ['electric', 'electricista'],
  ['gas', 'gasista'],
  ['pint', 'pintor'],
  ['plom', 'plomero'],
  ['cerraj', 'cerrajero'],
  ['jardin', 'jardinero'],
  ['herrer', 'herrero'],
  ['aire', 'aire'],
  ['fumig', 'fumigador'],
  ['techis', 'techista'],
  ['todos', 'todos']
]

const icon = computed((): IconName => {
  const key = (props.name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const match = ROOTS.find(([root]) => key.includes(root))
  return `rubro-${match?.[1] ?? 'generico'}`
})
</script>

<template>
  <AppIcon :name="icon" :size="size" />
</template>

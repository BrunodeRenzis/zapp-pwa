<script setup lang="ts">
import { computed } from 'vue'

// Ícono de un rubro, elegido por su nombre (los rubros viven en la base y no
// tienen ícono propio). Se busca por la raíz del nombre para que también
// funcione con variantes ("Plomería", "Electricidad"); un rubro nuevo sin
// ícono asignado usa uno genérico. El rayo NO se usa: es el símbolo de Premium.
// Trazos basados en Lucide (lucide.dev, licencia ISC).
const props = withDefaults(defineProps<{
  // Nombre del rubro. 'todos' = ícono de "Todos los rubros".
  name?: string | null
  size?: number
}>(), {
  size: 14
})

const ICONS = {
  albanil: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9.33h18M3 14.67h18M8 4v5.33M16 4v5.33M12 9.33v5.34M8 14.67V20M16 14.67V20"/>',
  carpintero: '<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
  electricista: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  gasista: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  pintor: '<rect x="2" y="2" width="16" height="6" rx="2"/><path d="M10 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="8" y="16" width="4" height="6" rx="1"/>',
  plomero: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  cerrajero: '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
  jardinero: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  herrero: '<path d="M4 3 2 5v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M6 8h4"/><path d="M6 18h4"/><path d="m12 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M14 8h4"/><path d="M14 18h4"/><path d="m20 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/>',
  aire: '<path d="M2 12h20"/><path d="M12 2v20"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
  fumigador: '<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
  // Techo con una gota: no es la casa de "Inicio"
  techista: '<path d="M2 11.5 12 3l10 8.5"/><path d="M6 11.5 12 6.4l6 5.1"/><path d="M12 13.5c-1.3 1.9-2 3.1-2 4.1a2 2 0 0 0 4 0c0-1-.7-2.2-2-4.1z"/>',
  todos: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  generico: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect x="2" y="6" width="20" height="14" rx="2"/>'
} as const

// Raíz del nombre → ícono (sin tildes ni mayúsculas)
const ROOTS: [string, keyof typeof ICONS][] = [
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

const markup = computed(() => {
  const key = (props.name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const match = ROOTS.find(([root]) => key.includes(root))
  return ICONS[match?.[1] ?? 'generico']
})
</script>

<template>
  <!-- markup sale de la tabla fija de arriba, nunca de datos del usuario -->
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="shrink-0"
    v-html="markup"
  />
</template>

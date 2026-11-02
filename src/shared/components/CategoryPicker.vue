<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import CategoryIcon from './CategoryIcon.vue'

// Selector de rubro desplegable, cada opción con su ícono (el <select> nativo
// no puede mostrar íconos). Con 12 rubros una grilla ocupaba media pantalla.
// v-model = id del rubro elegido.
const props = withDefaults(defineProps<{
  modelValue: string
  categories: { id: string; name: string }[]
  placeholder?: string
  // Nombre para lectores de pantalla
  label?: string
  invalid?: boolean
}>(), {
  placeholder: 'Elegí un rubro',
  label: 'Rubro',
  invalid: false
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const uid = `rubros-${Math.random().toString(36).slice(2, 8)}`
const root = ref<HTMLElement>()
const list = ref<HTMLElement>()
const open = ref(false)
// Abre hacia arriba si abajo no hay lugar (por ejemplo, cerca de la barra de navegación)
const upward = ref(false)
// Opción resaltada al moverse con el teclado
const active = ref(-1)

const selected = computed(() => props.categories.find(c => c.id === props.modelValue))

function showActive() {
  nextTick(() => list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
}

function openList() {
  const box = root.value!.getBoundingClientRect()
  const below = window.innerHeight - box.bottom
  upward.value = below < 320 && box.top > below
  active.value = Math.max(0, props.categories.findIndex(c => c.id === props.modelValue))
  open.value = true
  showActive()
}

function choose(id: string) {
  emit('update:modelValue', id)
  open.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openList()
    }
    return
  }
  const total = props.categories.length
  if (e.key === 'Escape' || e.key === 'Tab') {
    open.value = false
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    active.value = (active.value + (e.key === 'ArrowDown' ? 1 : total - 1)) % total
    showActive()
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    const cat = props.categories[active.value]
    if (cat) choose(cat.id)
  }
}

function onPointerdown(e: PointerEvent) {
  if (open.value && !root.value?.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', onPointerdown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerdown))
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="label"
      :aria-expanded="open"
      :aria-controls="uid"
      :aria-activedescendant="open && active >= 0 ? `${uid}-${active}` : undefined"
      :aria-invalid="invalid || undefined"
      :class="[
        'w-full flex items-center gap-2.5 rounded-md border bg-white px-3 py-2.5 text-sm text-left transition focus:outline-none focus:ring-2 focus:ring-azul-acero',
        invalid ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40'
      ]"
      @click="open ? (open = false) : openList()"
      @keydown="onKeydown"
    >
      <template v-if="selected">
        <CategoryIcon :name="selected.name" :size="18" class="text-azul-medio" />
        <span class="flex-1 min-w-0 truncate text-dark">{{ selected.name }}</span>
      </template>
      <span v-else class="flex-1 min-w-0 truncate text-azul-gris/40">{{ placeholder }}</span>
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="shrink-0 text-azul-gris/60 transition-transform"
        :class="open ? 'rotate-180' : ''"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>

    <ul
      v-if="open"
      :id="uid"
      ref="list"
      role="listbox"
      :aria-label="label"
      :class="[
        'absolute left-0 right-0 z-30 max-h-72 overflow-y-auto bg-white rounded-xl border border-azul-medio/15 shadow-lg p-1.5',
        upward ? 'bottom-full mb-1' : 'top-full mt-1'
      ]"
    >
      <li
        v-for="(cat, i) in categories"
        :id="`${uid}-${i}`"
        :key="cat.id"
        role="option"
        :aria-selected="cat.id === modelValue"
        :class="[
          'flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg cursor-pointer transition-colors',
          cat.id === modelValue ? 'bg-terracota/10 text-terracota font-semibold' : i === active ? 'bg-crema text-dark' : 'text-dark'
        ]"
        @pointermove="active = i"
        @click="choose(cat.id)"
      >
        <CategoryIcon :name="cat.name" :size="18" />
        <span class="flex-1 min-w-0">{{ cat.name }}</span>
        <AppIcon v-if="cat.id === modelValue" name="check" :size="16" />
      </li>
    </ul>
  </div>
</template>

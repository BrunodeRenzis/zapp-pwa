<script setup lang="ts">
import { ref, computed, useId } from 'vue'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'

export interface JobFilters {
  estado: string
  urgencias: string[]
  rubros: string[]
  maxDistance: number | null
}

const props = defineProps<{
  categories: { id: string; name: string }[]
  showEstado?: boolean
  initial: JobFilters
  // Para el botón "Ver 5 trabajos": cuántos resultados daría lo elegido
  countFor?: (filters: JobFilters) => number
  noun?: { singular: string; plural: string }
}>()

const emit = defineEmits<{ close: []; apply: [filters: JobFilters] }>()
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()

const estado = ref(props.initial.estado)
const urgencias = ref<string[]>([...props.initial.urgencias])
const rubros = ref<string[]>([...props.initial.rubros])
const maxDistance = ref<number | null>(props.initial.maxDistance)

const estadoOpts = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'aceptado', label: 'Aceptados' },
  { value: 'en_proceso', label: 'En proceso' },
  { value: 'finalizado', label: 'Finalizados' },
  { value: 'cancelado', label: 'Cancelados' }
]
const urgenciaOpts = [
  { value: 'urgente', label: 'Urgente' },
  { value: 'esta_semana', label: 'Esta semana' },
  { value: 'flexible', label: 'Flexible' }
]
const distOpts: { value: number | null; label: string }[] = [
  { value: null, label: 'Cualquiera' },
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' }
]

function toggleUrgencia(v: string) {
  urgencias.value = urgencias.value.includes(v) ? urgencias.value.filter(x => x !== v) : [...urgencias.value, v]
}
function toggleRubro(v: string) {
  rubros.value = rubros.value.includes(v) ? rubros.value.filter(x => x !== v) : [...rubros.value, v]
}

function clear() {
  estado.value = 'todos'
  urgencias.value = []
  rubros.value = []
  maxDistance.value = null
}

const draft = computed<JobFilters>(() => ({
  estado: estado.value,
  urgencias: [...urgencias.value],
  rubros: [...rubros.value],
  maxDistance: maxDistance.value
}))

// "Ver 5 trabajos" (o "Aplicar filtros" si la vista no informa la cantidad)
const applyLabel = computed(() => {
  if (!props.countFor || !props.noun) return 'Aplicar filtros'
  const n = props.countFor(draft.value)
  return `Ver ${n} ${n === 1 ? props.noun.singular : props.noun.plural}`
})

function apply() {
  emit('apply', draft.value)
}

const pillBase = 'px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all'
function sel(active: boolean) {
  return active ? 'bg-azul-acero border-azul-acero text-white' : 'bg-white border-azul-medio/25 text-azul-medio'
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="emit('close')">
      <div role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl max-h-[88vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-5">
          <h2 :id="titleId" class="text-lg font-bold text-dark">Filtros</h2>
          <button type="button" class="text-terracota" aria-label="Cerrar" @click="emit('close')">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <!-- Estado (solo Presupuestos) -->
        <template v-if="showEstado">
          <p class="text-sm font-semibold text-dark mb-2">Estado del trabajo</p>
          <div class="flex flex-wrap gap-2 mb-5" role="group" aria-label="Estado del trabajo">
            <button
              v-for="o in estadoOpts"
              :key="o.value"
              type="button"
              :aria-pressed="estado === o.value"
              :class="[pillBase, sel(estado === o.value)]"
              @click="estado = o.value"
            >
              {{ o.label }}
            </button>
          </div>
        </template>

        <!-- Urgencia -->
        <p class="text-sm font-semibold text-dark mb-2">Urgencia del trabajo</p>
        <div class="flex flex-wrap gap-2 mb-5" role="group" aria-label="Urgencia del trabajo">
          <button
            v-for="o in urgenciaOpts"
            :key="o.value"
            type="button"
            :aria-pressed="urgencias.includes(o.value)"
              :class="[pillBase, sel(urgencias.includes(o.value))]"
            @click="toggleUrgencia(o.value)"
          >
            {{ o.label }}
          </button>
        </div>

        <!-- Rubro (con uno solo no hay nada que elegir) -->
        <template v-if="categories.length > 1">
          <p class="text-sm font-semibold text-dark mb-2">Rubro</p>
          <div class="flex flex-wrap gap-2 mb-5" role="group" aria-label="Rubro">
            <button
              v-for="c in categories"
              :key="c.id"
              type="button"
              :aria-pressed="rubros.includes(c.id)"
              :class="[pillBase, sel(rubros.includes(c.id)), 'inline-flex items-center gap-1.5']"
              @click="toggleRubro(c.id)"
            >
              <CategoryIcon :name="c.name" />
              {{ c.name }}
            </button>
          </div>
        </template>

        <!-- Distancia -->
        <p class="text-sm font-semibold text-dark mb-2">Distancia</p>
        <div class="flex flex-wrap gap-2 mb-6" role="group" aria-label="Distancia">
          <button
            v-for="o in distOpts"
            :key="String(o.value)"
            type="button"
            :aria-pressed="maxDistance === o.value"
              :class="[pillBase, sel(maxDistance === o.value)]"
            @click="maxDistance = o.value"
          >
            {{ o.label }}
          </button>
        </div>

        <div class="flex gap-3">
          <button
            class="px-5 py-3 rounded-button border border-azul-medio/25 text-azul-medio font-semibold active:scale-95 transition-transform"
            @click="clear"
          >
            Limpiar
          </button>
          <button
            class="flex-1 bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3 rounded-button transition-colors active:scale-[0.99]"
            @click="apply"
          >
            {{ applyLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

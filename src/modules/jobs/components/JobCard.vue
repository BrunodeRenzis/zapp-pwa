<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '@/shared/utils/icons'
import type { JobPersonInfo, JobProgress } from '@/modules/jobs/utils/jobProgress'
import AppIcon from '@/shared/components/AppIcon.vue'
import JobCardHeader from './JobCardHeader.vue'
import JobPerson from './JobPerson.vue'
import JobProgressBar from './JobProgressBar.vue'
import JobNextStep from './JobNextStep.vue'

// Tarjeta de trabajo de todo el proceso (Solicitudes, En curso, Inicio y Mis
// presupuestos). Responde tres preguntas: qué es, con quién y qué hay que hacer
// ahora. Toda la tarjeta lleva al detalle; adentro solo son tocables la acción
// del próximo paso, el chat y "Más opciones".
// headingTag: h2 si la lista va directo bajo el h1 de la pantalla, h3 si va dentro de una sección con h2
withDefaults(defineProps<{
  to: RouteLocationRaw
  title: string
  categoryName?: string | null
  meta?: (string | null | undefined | false)[]
  urgency?: string | null
  progress: JobProgress
  person?: JobPersonInfo | null
  amount?: number | null
  amountNote?: string
  amountNoteIcon?: IconName
  chat?: { to: RouteLocationRaw; label: string } | null
  showMore?: boolean
  headingTag?: 'h2' | 'h3'
}>(), { headingTag: 'h3' })

defineEmits<{ more: [] }>()
</script>

<template>
  <article class="relative bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 flex flex-col gap-3 transition-colors hover:border-azul-acero/30">
    <!-- Enlace que cubre toda la tarjeta (los botones de adentro van por encima, z-10) -->
    <RouterLink :to="to" class="absolute inset-0 rounded-xl" :aria-label="`Ver ${title}`" />

    <JobCardHeader
      :heading-tag="headingTag"
      :title="title"
      :category-name="categoryName"
      :meta="meta"
      :urgency="urgency"
      :status-label="progress.statusLabel"
      :status-tone="progress.statusTone"
    />

    <JobPerson
      v-if="person"
      :person="person"
      :amount="amount"
      :amount-note="amountNote"
      :amount-note-icon="amountNoteIcon"
    />

    <JobProgressBar v-if="progress.step != null" :step="progress.step" :label="progress.stepLabel" />

    <JobNextStep v-if="progress.next" :next="progress.next" class="relative z-10" />

    <div v-if="chat || showMore" class="relative z-10 flex items-center gap-5 text-xs font-semibold text-azul-medio">
      <RouterLink v-if="chat" :to="chat.to" class="inline-flex items-center gap-1.5 py-1 hover:text-azul-acero">
        <AppIcon name="message" :size="14" />
        {{ chat.label }}
      </RouterLink>
      <button v-if="showMore" type="button" class="inline-flex items-center gap-1.5 py-1 hover:text-azul-acero" @click="$emit('more')">
        <AppIcon name="more" :size="14" />
        Más opciones
      </button>
    </div>
  </article>
</template>

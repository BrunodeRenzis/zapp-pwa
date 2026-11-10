<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, useId } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import type { Job } from '@/types/database'
import PhotoPicker from '@/shared/components/PhotoPicker.vue'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, textError } from '@/shared/utils/validation'

const props = withDefaults(defineProps<{
  job: Job
  /** A quién se denuncia: al profesional (cliente denuncia) o al cliente (profesional denuncia) */
  target?: 'professional' | 'client'
  /** El profesional responde a la denuncia del cliente: sin motivo para elegir */
  response?: boolean
}>(), { target: 'professional', response: false })

const RESPUESTA = 'Respuesta a la denuncia del cliente'

const emit = defineEmits<{ close: []; sent: [] }>()

const auth = useAuthStore()
const toast = useToast()

const MAX_PHOTOS = 3

const motivosProfesional: { label: string; type: string }[] = [
  { label: 'El profesional no se presentó', type: 'no_show' },
  { label: 'Trabajo mal realizado / daños', type: 'other' },
  { label: 'Cobro indebido o fuera de la app', type: 'fraud' },
  { label: 'Comportamiento inapropiado', type: 'inappropriate' },
  { label: 'Otro', type: 'other' }
]
const motivosCliente: { label: string; type: string }[] = [
  { label: 'El cliente no pagó', type: 'fraud' },
  { label: 'Pidió operar fuera de la app', type: 'fraud' },
  { label: 'Comportamiento inapropiado', type: 'inappropriate' },
  { label: 'Datos falsos del trabajo', type: 'other' },
  { label: 'Otro', type: 'other' }
]
const motivos = props.target === 'client' ? motivosCliente : motivosProfesional
const reportedId = computed(() =>
  props.target === 'client' ? props.job.client_id : props.job.selected_professional_id
)

const motivo = ref(motivos[0].label)
const descripcion = ref('')
// La descripción es obligatoria: es lo que el equipo lee para resolver
const { errors, touch, validate } = useFormErrors({
  descripcion: () => textError(descripcion.value, { required: 'Contanos qué pasó.', min: 10, max: LIMITS.reportDescription })
})
const submitting = ref(false)
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()

const photoFiles = ref<File[]>([])

async function uploadEvidence(): Promise<string[]> {
  if (!photoFiles.value.length || !auth.user?.id) return []
  const urls: string[] = []
  for (let i = 0; i < photoFiles.value.length; i++) {
    const file = photoFiles.value[i]
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${auth.user.id}/${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('reports').upload(path, file, { upsert: true })
    if (error) { console.error('No se pudo subir una foto de la denuncia (se envía sin ella):', error); continue }
    urls.push(supabase.storage.from('reports').getPublicUrl(path).data.publicUrl)
  }
  return urls
}

async function submit() {
  if (!auth.user?.id || !reportedId.value) {
    toast.error('No se puede denunciar este trabajo.')
    return
  }
  if (!(await validate())) return
  submitting.value = true
  try {
    const evidence = await uploadEvidence()
    const selected = motivos.find(m => m.label === motivo.value)
    const report = {
      reporter_id: auth.user.id,
      reported_id: reportedId.value,
      type: props.response ? 'other' : selected?.type ?? 'other',
      reason: props.response ? RESPUESTA : motivo.value,
      description: descripcion.value.trim(),
      evidence_urls: evidence
    }
    // job_id llega con supabase/sql/14; si la base todavía no lo tiene, se guarda sin él
    let { error } = await supabase.from('reports').insert({ ...report, job_id: props.job.id })
    if (error?.code === 'PGRST204') ({ error } = await supabase.from('reports').insert(report))
    if (error) throw new Error(error.message)
    emit('sent')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar la denuncia')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="emit('close')">
      <div role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl max-h-[92vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-3">
          <h2 :id="titleId" class="text-lg font-bold text-dark">{{ response ? 'Contar tu versión' : 'Denunciar trabajo' }}</h2>
          <button type="button" class="text-terracota" aria-label="Cerrar" @click="emit('close')">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div class="bg-terracota/10 border border-terracota/30 rounded-xl px-3.5 py-2.5 mb-5">
          <p class="flex gap-2 text-xs text-terracota leading-relaxed">
            <AppIcon name="flag" :size="16" class="mt-px" />
<span v-if="response">Tu versión le llega al equipo de moderación junto con la denuncia del cliente sobre este trabajo.</span>
<span v-else>Las denuncias se revisan por el equipo de moderación. El uso indebido podría afectar a tu cuenta.</span>
          </p>
        </div>

        <!-- Motivo -->
        <p v-if="!response" :id="`${titleId}-motivo`" class="text-sm font-medium text-azul-gris mb-2">Motivo de la denuncia</p>
        <div v-if="!response" class="flex flex-col gap-2 mb-5" role="radiogroup" :aria-labelledby="`${titleId}-motivo`">
          <button
            v-for="m in motivos"
            :key="m.label"
            type="button"
            role="radio"
            :aria-checked="motivo === m.label"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm text-left transition-colors"
            :class="motivo === m.label ? 'border-terracota bg-terracota/5 text-dark font-medium' : 'border-azul-medio/20 text-azul-medio'"
            @click="motivo = m.label"
          >
            {{ m.label }}
            <span class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center" :class="motivo === m.label ? 'border-terracota' : 'border-azul-medio/30'">
              <span v-if="motivo === m.label" class="w-2 h-2 rounded-full bg-terracota" />
            </span>
          </button>
        </div>

        <!-- Descripción -->
        <label :for="`${titleId}-descripcion`" class="block text-sm font-medium text-azul-gris mb-2">Descripción</label>
        <AppTextarea
          :id="`${titleId}-descripcion`"
          v-model="descripcion"
          :placeholder="response ? 'Contá cómo hiciste el trabajo y qué pasó con el cliente...' : 'Contanos qué pasó...'"
          :maxlength="LIMITS.reportDescription"
          :error="errors.descripcion"
          class="mb-5"
          @blur="touch('descripcion')"
        />

        <!-- Pruebas -->
        <p class="text-sm font-medium text-azul-gris mb-2">
          Adjuntar pruebas <span class="normal-case font-normal text-azul-medio/60">(opcional · {{ photoFiles.length }} de {{ MAX_PHOTOS }})</span>
        </p>
        <PhotoPicker v-model="photoFiles" :max="MAX_PHOTOS" class="mb-6" />

        <button
          class="w-full bg-terracota hover:bg-terracota-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="submitting"
          @click="submit"
        >
          <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <AppIcon v-if="!submitting" name="flag" :size="16" />
          {{ response ? 'Enviar mi versión' : 'Enviar denuncia' }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

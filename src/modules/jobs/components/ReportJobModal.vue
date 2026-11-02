<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import type { Job } from '@/types/database'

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
const submitting = ref(false)

const photoFiles = ref<File[]>([])
const photoPreviews = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

function openPicker() { fileInput.value?.click() }
function onPickPhotos(e: Event) {
  const input = e.target as HTMLInputElement
  for (const file of Array.from(input.files ?? [])) {
    if (photoFiles.value.length >= MAX_PHOTOS) break
    photoFiles.value.push(file)
    photoPreviews.value.push(URL.createObjectURL(file))
  }
  input.value = ''
}
function removePhoto(i: number) {
  URL.revokeObjectURL(photoPreviews.value[i])
  photoFiles.value.splice(i, 1)
  photoPreviews.value.splice(i, 1)
}

async function uploadEvidence(): Promise<string[]> {
  if (!photoFiles.value.length || !auth.user?.id) return []
  const urls: string[] = []
  for (let i = 0; i < photoFiles.value.length; i++) {
    const file = photoFiles.value[i]
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${auth.user.id}/${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('reports').upload(path, file, { upsert: true })
    if (error) { console.error('Evidence upload error:', error); continue }
    urls.push(supabase.storage.from('reports').getPublicUrl(path).data.publicUrl)
  }
  return urls
}

async function submit() {
  if (!auth.user?.id || !reportedId.value) {
    toast.error('No se puede denunciar este trabajo.')
    return
  }
  if (!descripcion.value.trim()) {
    toast.error('Contanos qué pasó en la descripción.')
    return
  }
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
      <div class="w-full max-w-md bg-white rounded-t-2xl max-h-[92vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-lg font-bold text-dark">{{ response ? 'Contar tu versión' : 'Denunciar trabajo' }}</h2>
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
        <p v-if="!response" class="text-sm font-medium text-azul-gris mb-2">Motivo de la denuncia</p>
        <div v-if="!response" class="flex flex-col gap-2 mb-5">
          <button
            v-for="m in motivos"
            :key="m.label"
            type="button"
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
        <p class="text-sm font-medium text-azul-gris mb-2">Descripción</p>
        <textarea
          v-model="descripcion"
          rows="3"
          :placeholder="response ? 'Contá cómo hiciste el trabajo y qué pasó con el cliente...' : 'Contanos qué pasó...'"
          class="w-full rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero hover:border-azul-gris/40 resize-none mb-5"
        />

        <!-- Pruebas -->
        <p class="text-sm font-medium text-azul-gris mb-2">
          Adjuntar pruebas <span class="normal-case font-normal text-azul-medio/60">(opcional)</span>
        </p>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onPickPhotos" />
        <div class="grid grid-cols-3 gap-2.5 mb-6">
          <div v-for="(src, i) in photoPreviews" :key="i" class="relative aspect-square rounded-xl overflow-hidden border border-azul-medio/15">
            <img :src="src" class="w-full h-full object-cover" alt="" />
            <button type="button" class="absolute top-1 right-1 w-5 h-5 rounded-button bg-dark/70 text-white flex items-center justify-center" @click="removePhoto(i)">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <button
            v-if="photoPreviews.length < MAX_PHOTOS"
            type="button"
            class="aspect-square rounded-xl bg-azul-medio/15 flex flex-col items-center justify-center gap-1 text-azul-medio active:scale-95 transition-transform"
            @click="openPicker"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" />
            </svg>
            <span class="text-[10px] font-medium">Agregar foto</span>
          </button>
        </div>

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

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { urgencyLabel, formatCurrency, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const MAX_PHOTOS = 3
const loading = ref(true)
const submitting = ref(false)
const message = ref('')
const photoFiles = ref<File[]>([])
const photoPreviews = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const myAmount = computed(() => job.value?.quotes?.find(q => q.id === job.value?.accepted_quote_id)?.amount ?? 0)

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
async function uploadPhotos(): Promise<string[]> {
  if (!photoFiles.value.length || !auth.user?.id) return []
  const urls: string[] = []
  for (let i = 0; i < photoFiles.value.length; i++) {
    const file = photoFiles.value[i]
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${auth.user.id}/${props.id}/done-${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('job-photos').upload(path, file, { upsert: true })
    if (error) { console.error(error); continue }
    urls.push(supabase.storage.from('job-photos').getPublicUrl(path).data.publicUrl)
  }
  return urls
}

async function markDone() {
  if (!job.value || !auth.user?.id) return
  // Obligatorio: fotos del trabajo terminado (el "después" de la galería)
  if (photoFiles.value.length === 0) {
    toast.error('Subí al menos una foto del trabajo terminado para publicarlo en tu galería.')
    return
  }
  submitting.value = true
  try {
    const photos = await uploadPhotos()
    if (!photos.length) throw new Error('No se pudieron subir las fotos. Reintentá.')

    // Publicar en la galería ANTES de marcar completado (idempotente:
    // si ya existe la publicación de este trabajo, no la duplica).
    const { data: existing } = await supabase
      .from('portfolio_items')
      .select('id')
      .eq('job_id', job.value.id)
      .maybeSingle()
    if (!existing) {
      const { error: portErr } = await supabase.from('portfolio_items').insert({
        professional_id: auth.user.id,
        job_id: job.value.id,
        before_photos: job.value.photos ?? [],
        after_photos: photos,
        is_visible: true
      })
      if (portErr) throw new Error('No se pudo publicar el trabajo en tu galería. Reintentá.')
    }

    // El profesional finaliza (fotos + galería) pero el trabajo queda EN PROCESO
    // hasta que el CLIENTE confirme la finalización.
    const { error } = await supabase.from('jobs').update({
      completion_photos: photos,
      completion_message: message.value.trim() || null
    }).eq('id', job.value.id)
    if (error) throw new Error(error.message)

    toast.success('Trabajo finalizado. Esperá la confirmación del cliente.')
    router.replace(`/professional/jobs/${job.value.id}/rate-client`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al finalizar el trabajo')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <!-- Header -->
    <header class="sticky top-0 z-20 bg-azul-acero text-white px-4 py-3.5 flex items-center gap-3 shrink-0">
      <button class="text-amarillo active:scale-90 transition-transform" @click="router.back()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <h1 class="text-lg font-bold">Finalizar trabajo</h1>
    </header>

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job" class="flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]">
        <!-- Badges + monto -->
        <div class="flex items-start justify-between gap-2 mb-3">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
              <span class="w-1.5 h-1.5 rounded-full bg-azul-medio" />{{ job.category?.name }}
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium" :class="urgencyTextColor(job.urgency)">
              <span class="w-1.5 h-1.5 rounded-full" :class="urgencyDotColor(job.urgency)" />{{ urgencyLabel(job.urgency) }}
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold" :class="jobEstadoBadge(job.status)">
              <span class="w-1.5 h-1.5 rounded-full bg-white/70" />{{ jobEstadoLabel(job.status) }}
            </span>
          </div>
          <p class="text-base font-bold text-azul-acero shrink-0">{{ formatCurrency(myAmount) }}</p>
        </div>

        <h2 class="text-lg font-bold text-dark leading-snug mb-1">{{ job.title }}</h2>
        <p class="text-xs text-azul-medio mb-5">{{ [job.city, job.province].filter(Boolean).join(', ') }}</p>

        <!-- Evidencia -->
        <h3 class="text-sm font-semibold text-azul-acero mb-1">Fotos del trabajo terminado <span class="text-terracota">*</span></h3>
        <p class="text-xs text-azul-medio mb-2">Obligatorio: se publican en tu galería junto con las fotos iniciales (antes y después).</p>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onPickPhotos" />
        <div class="grid grid-cols-3 gap-2.5 mb-5">
          <div v-for="(src, i) in photoPreviews" :key="i" class="relative aspect-square rounded-xl overflow-hidden border border-azul-medio/15">
            <img :src="src" class="w-full h-full object-cover" alt="" />
            <button type="button" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-dark/70 text-white flex items-center justify-center" @click="removePhoto(i)">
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

        <!-- Mensaje -->
        <h3 class="text-sm font-semibold text-azul-acero mb-2">Mensaje</h3>
        <textarea
          v-model="message"
          rows="4"
          placeholder="Contale al cliente cómo y cuándo lo resolviste"
          class="w-full rounded-xl border border-azul-medio/25 bg-white px-3.5 py-3 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none mb-5"
        />

        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="submitting"
          @click="markDone"
        >
          <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          ✓ Marcar como terminado
        </button>
      </div>
    </div>
  </div>
</template>

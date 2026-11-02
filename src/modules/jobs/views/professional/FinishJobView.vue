<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { proJobProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import { AUTO_CONFIRM_DAYS } from '@/modules/jobs/utils/autoConfirm'
import JobCardHeader from '@/modules/jobs/components/JobCardHeader.vue'
import JobPerson from '@/modules/jobs/components/JobPerson.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'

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

// Cabecera igual a la de las tarjetas: estado y cliente con lo que cobro
const progress = computed(() => proJobProgress(job.value!, { meId: auth.user?.id, myQuoteStatus: 'accepted' }))
const clientPerson = computed<JobPersonInfo | null>(() => {
  const c = job.value?.client as any
  if (!c?.full_name) return null
  return { name: c.full_name, avatarUrl: c.avatar_url, rating: c.rating_avg, ratingCount: c.rating_count, role: 'Cliente' }
})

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

    toast.success(`Trabajo finalizado. Si el cliente no lo confirma en ${AUTO_CONFIRM_DAYS} días, se confirma solo.`)
    router.replace(`/professional/jobs/${job.value.id}/rate-client`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al finalizar el trabajo')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Finalizar trabajo" :fallback="`/professional/jobs/${id}`" />


    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job" class="flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4">
        <JobCardHeader
          :title="job.title"
          :category-name="job.category?.name"
          :meta="[job.category?.name, job.city]"
          :status-label="progress.statusLabel"
          :status-tone="progress.statusTone"
          large
          heading-tag="h2"
        />
        <JobPerson
          v-if="clientPerson"
          :person="clientPerson"
          :amount="myAmount"
          amount-note="Tu presupuesto"
          class="mt-4 pt-4 border-t border-azul-gris/10"
        />

        <!-- Evidencia -->
        <h3 class="text-sm font-semibold text-azul-acero mt-5 mb-1">Fotos del trabajo terminado <span class="text-terracota">*</span></h3>
        <p class="text-xs text-azul-medio mb-2">Obligatorio: se publican en tu galería junto con las fotos iniciales (antes y después).</p>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onPickPhotos" />
        <div class="grid grid-cols-3 gap-2.5 mb-5">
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

        <!-- Mensaje -->
        <h3 class="text-sm font-semibold text-azul-acero mb-2">Mensaje</h3>
        <textarea
          v-model="message"
          rows="4"
          placeholder="Contale al cliente cómo y cuándo lo resolviste"
          class="w-full rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero hover:border-azul-gris/40 resize-none mb-5"
        />

        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="submitting"
          @click="markDone"
        >
          <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <AppIcon v-if="!submitting" name="check" :size="18" class="stroke-[2.5]" />
          Marcar como terminado
        </button>
      </div>
    </div>
  </div>
</template>

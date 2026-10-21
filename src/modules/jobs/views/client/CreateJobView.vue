<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import type { CreateJobForm } from '@/modules/jobs/types'
import LocationPicker from '@/modules/jobs/components/LocationPicker.vue'
import AppInput from '@/shared/components/AppInput.vue'
import CategoryPicker from '@/shared/components/CategoryPicker.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'

const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const { gate } = usePremiumGate()
const loading = ref(false)
const activeJobsCount = ref(0)

const MAX_PHOTOS = 3
const photoFiles = ref<File[]>([])
const photoPreviews = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

function openPicker() {
  fileInput.value?.click()
}

function onPickPhotos(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const file of files) {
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
    const path = `${auth.user.id}/${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('job-photos').upload(path, file, { upsert: true })
    if (error) { console.error('Upload error:', error); continue }
    const { data } = supabase.storage.from('job-photos').getPublicUrl(path)
    urls.push(data.publicUrl)
  }
  return urls
}
const form = ref<CreateJobForm>({
  category_id: '',
  title: '',
  description: '',
  urgency: 'flexible',
  city: auth.profile?.city ?? '',
  province: auth.profile?.province ?? '',
  address: auth.profile?.address ?? '',
  latitude: auth.profile?.latitude ?? null,
  longitude: auth.profile?.longitude ?? null
})

onMounted(async () => {
  jobsStore.fetchCategories()
  if (auth.user?.id) {
    const { count } = await supabase
      .from('jobs')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', auth.user.id)
      .in('status', ['open', 'quoted', 'accepted', 'in_progress'])
    activeJobsCount.value = count ?? 0
  }
})

const maxJobs = computed(() => auth.planLimits.max_active_jobs)
const jobLimitReached = computed(() => activeJobsCount.value >= maxJobs.value)

const urgencyPills: { value: CreateJobForm['urgency']; label: string }[] = [
  { value: 'urgente', label: 'Urgente' },
  { value: 'esta_semana', label: 'Esta semana' },
  { value: 'flexible', label: 'Flexible' }
]

function handleUrgencyChange(val: CreateJobForm['urgency']) {
  if (val === 'urgente' && !auth.planLimits.allows_urgency) {
    gate('La urgencia "Urgente" permite que tu trabajo sea visto con prioridad por los profesionales. Disponible en el plan Premium.')
    form.value.urgency = 'flexible'
    return
  }
  form.value.urgency = val
}

async function submit() {
  if (!auth.user?.id) return
  if (jobLimitReached.value) {
    gate(`Alcanzaste el límite de ${maxJobs.value} trabajos activos simultáneos del plan gratuito. Con Premium podés publicar sin límites.`)
    return
  }
  loading.value = true
  try {
    const photos = await uploadPhotos()
    const job = await jobsStore.createJob({
      client_id: auth.user.id,
      category_id: form.value.category_id,
      title: form.value.title,
      description: form.value.description,
      urgency: form.value.urgency,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null,
      latitude: form.value.latitude,
      longitude: form.value.longitude,
      photos
    })
    router.replace(`/client/jobs/published/${job.id}`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al publicar')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Publicar trabajo" fallback="/client/jobs" />

    <!-- Body -->
    <form class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-5" @submit.prevent="submit">
      <!-- Alerta límite de plan -->
      <div v-if="jobLimitReached" class="p-4 bg-amarillo/10 border border-amarillo/30 rounded-xl">
        <p class="font-semibold text-dark text-sm">Límite de trabajos alcanzado</p>
        <p class="text-xs text-azul-medio mt-1">
          Con el plan gratuito podés tener hasta {{ maxJobs }} trabajos activos simultáneos. Pasate a Premium para publicar sin límites.
        </p>
      </div>

      <!-- Rubro -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Rubro</label>
        <CategoryPicker v-model="form.category_id" :categories="jobsStore.categories" />
      </div>

      <!-- Título -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Título</label>
        <AppInput v-model="form.title" placeholder="Ej: Pérdida de agua bajo la pileta" required />
      </div>

      <!-- Descripción -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Descripción</label>
        <textarea
          v-model="form.description"
          rows="4"
          placeholder="Contanos qué pasó, hace cuánto, etc."
          required
          class="w-full rounded-xl border border-azul-medio/25 bg-white px-3.5 py-3 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>

      <!-- Fotos del inconveniente -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">
          Fotos del inconveniente <span class="text-azul-medio/50 normal-case font-normal">(opcional)</span>
        </label>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onPickPhotos" />
        <div class="grid grid-cols-3 gap-2.5">
          <template v-for="i in MAX_PHOTOS" :key="i">
            <!-- Slot con foto -->
            <div
              v-if="photoPreviews[i - 1]"
              class="relative aspect-square rounded-xl overflow-hidden border border-azul-medio/15"
            >
              <img :src="photoPreviews[i - 1]" class="w-full h-full object-cover" alt="" />
              <button
                type="button"
                class="absolute top-1 right-1 w-5 h-5 rounded-button bg-dark/70 text-white flex items-center justify-center"
                @click="removePhoto(i - 1)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>

            <!-- Slot vacío: Agregar foto -->
            <button
              v-else
              type="button"
              class="aspect-square rounded-xl bg-azul-medio/30 flex flex-col items-center justify-center gap-1 text-azul-medio/80 active:scale-95 transition-transform"
              @click="openPicker"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" />
              </svg>
              <span class="text-[10px] font-medium">Agregar foto</span>
            </button>
          </template>
        </div>
      </div>

      <!-- Urgencia -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Urgencia</label>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="opt in urgencyPills"
            :key="opt.value"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1 rounded-button text-xs font-semibold border transition-all whitespace-nowrap"
            :class="form.urgency === opt.value
              ? (opt.value === 'urgente'
                  ? 'bg-terracota border-terracota text-white'
                  : 'bg-azul-acero border-azul-acero text-white')
              : 'bg-white border-azul-medio/25 text-azul-medio'"
            @click="handleUrgencyChange(opt.value)"
          >
            {{ opt.label }}
            <PremiumBadge v-if="opt.value === 'urgente' && !auth.planLimits.allows_urgency" />
          </button>
        </div>
      </div>

      <!-- Ubicación -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Ubicación</label>
        <LocationPicker v-model="form" />
      </div>
    </form>

    <!-- Footer CTA -->
    <div class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="loading || (!jobLimitReached && (!form.category_id || !form.title || !form.description))"
        @click="submit"
      >
        <svg v-if="loading" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Publicar
        <PremiumBadge v-if="jobLimitReached && !auth.isPremium" />
      </button>
    </div>
  </div>
</template>

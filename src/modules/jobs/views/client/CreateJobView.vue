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
import AppSelect from '@/shared/components/AppSelect.vue'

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
      .in('status', ['open', 'quoted', 'in_progress'])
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
    gate('La urgencia "Para hoy" permite que tu trabajo sea visto con prioridad por los profesionales. Disponible en el plan Premium.')
    form.value.urgency = 'flexible'
    return
  }
  form.value.urgency = val
}

const categoryOptions = () => jobsStore.categories.map(c => ({ value: c.id, label: c.name }))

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
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <!-- Header app navy -->
    <header class="sticky top-0 z-20 bg-azul-acero text-white px-4 py-3.5 flex items-center justify-between shrink-0">
      <span class="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0">
        <svg width="18" height="18" viewBox="0 0 741 762" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M145.673 107.326L108.85 147.197C98.3008 158.62 80.7723 160.09 68.4684 150.583L25.921 117.708C11.9885 106.942 10.2788 86.5494 22.2244 73.6147L81.3009 9.64624C86.9799 3.49702 94.9697 0 103.34 0H579.75C590.831 0 601.009 6.10769 606.222 15.8851L649.835 97.6794L679.474 153.267C684.178 162.089 684.178 172.674 679.474 181.496L475.624 563.812C471.816 570.954 465.284 576.254 457.511 578.509L424.051 588.217C410.426 592.17 395.894 586.039 389.219 573.52L371.933 541.101C367.23 532.279 367.23 521.693 371.933 512.871L518.983 237.084L548.622 181.496C553.326 172.674 553.326 162.089 548.622 153.267L527.453 113.564C522.24 103.787 512.061 97.6794 500.981 97.6794H167.712C159.341 97.6794 151.352 101.176 145.673 107.326Z" fill="#FEBD00"/>
          <path d="M595.327 654.674L632.15 614.803C642.699 603.38 660.228 601.91 672.532 611.417L715.079 644.292C729.012 655.058 730.721 675.451 718.776 688.385L659.699 752.354C654.02 758.503 646.03 762 637.66 762H161.25C150.169 762 139.991 755.892 134.778 746.115L91.165 664.321L61.526 608.733C56.8221 599.911 56.8221 589.326 61.526 580.504L265.376 198.188C269.184 191.046 275.716 185.746 283.489 183.491L316.949 173.783C330.574 169.83 345.106 175.961 351.781 188.48L369.067 220.899C373.77 229.721 373.77 240.307 369.067 249.129L222.017 524.916L192.378 580.504C187.674 589.326 187.674 599.911 192.378 608.733L213.547 648.436C218.76 658.213 228.939 664.321 240.019 664.321H573.288C581.659 664.321 589.648 660.824 595.327 654.674Z" fill="#1E2A35"/>
        </svg>
      </span>
      <div class="flex items-center gap-2.5">
        <span
          class="text-[10px] font-bold px-2 py-0.5 rounded-full"
          :class="auth.isPremium ? 'bg-amarillo text-dark' : 'bg-white/15 text-white'"
        >
          {{ auth.isPremium ? 'Premium' : 'Free' }}
        </span>
        <span class="relative">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amarillo ring-2 ring-azul-acero" />
        </span>
        <div class="w-8 h-8 rounded-full bg-terracota flex items-center justify-center text-sm font-bold text-white">
          {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
        </div>
      </div>
    </header>

    <!-- Sub-barra Volver -->
    <div class="relative bg-white border-b border-azul-medio/10 px-4 py-2.5 flex items-center shrink-0">
      <button
        class="inline-flex items-center gap-0.5 bg-terracota hover:bg-terracota-dark text-white text-xs font-semibold px-2.5 py-1.5 rounded-md active:scale-95 transition-all"
        @click="router.back()"
      >
        ‹ Volver
      </button>
      <h1 class="absolute left-1/2 -translate-x-1/2 text-base font-bold text-dark">Publicar trabajo</h1>
    </div>

    <!-- Body -->
    <form class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-5" @submit.prevent="submit">
      <!-- Alerta límite de plan -->
      <div v-if="jobLimitReached" class="p-4 bg-amarillo/10 border border-amarillo/30 rounded-xl">
        <p class="font-semibold text-dark text-sm">Límite de trabajos alcanzado</p>
        <p class="text-xs text-azul-medio mt-1">
          Con el plan gratuito podés tener hasta {{ maxJobs }} trabajos activos simultáneos. Upgradeá a Premium para publicar sin límites.
        </p>
      </div>

      <!-- Rubro -->
      <div>
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-2">Rubro</label>
        <AppSelect
          v-model="form.category_id"
          :options="categoryOptions()"
          placeholder="Seleccioná un rubro"
          required
        />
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
                class="absolute top-1 right-1 w-5 h-5 rounded-full bg-dark/70 text-white flex items-center justify-center"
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
        <div class="flex gap-2">
          <button
            v-for="opt in urgencyPills"
            :key="opt.value"
            type="button"
            class="px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap"
            :class="form.urgency === opt.value
              ? (opt.value === 'urgente'
                  ? 'bg-terracota border-terracota text-white'
                  : 'bg-azul-acero border-azul-acero text-white')
              : 'bg-white border-azul-medio/25 text-azul-medio'"
            @click="handleUrgencyChange(opt.value)"
          >
            {{ opt.label }}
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
    <div class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10 pb-safe">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="!form.category_id || !form.title || !form.description || jobLimitReached || loading"
        @click="submit"
      >
        <svg v-if="loading" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Publicar
      </button>
    </div>
  </div>
</template>

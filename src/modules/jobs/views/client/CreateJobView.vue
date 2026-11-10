<script setup lang="ts">
import { ref, computed, onMounted, useId } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import type { CreateJobForm } from '@/modules/jobs/types'
import LocationPicker from '@/modules/jobs/components/LocationPicker.vue'
import AppInput from '@/shared/components/AppInput.vue'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, textError, placeError, addressError } from '@/shared/utils/validation'
import CategoryPicker from '@/shared/components/CategoryPicker.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import PhotoPicker from '@/shared/components/PhotoPicker.vue'

const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const { gate } = usePremiumGate()
const loading = ref(false)
const activeJobsCount = ref(0)

const MAX_PHOTOS = 3
const photoFiles = ref<File[]>([])

async function uploadPhotos(): Promise<string[]> {
  if (!photoFiles.value.length || !auth.user?.id) return []
  const urls: string[] = []
  for (let i = 0; i < photoFiles.value.length; i++) {
    const file = photoFiles.value[i]
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${auth.user.id}/${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('job-photos').upload(path, file, { upsert: true })
    if (error) { console.error('No se pudo subir una foto del trabajo (se publica sin ella):', error); continue }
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

// Al tocar "Publicar" se marca lo que falta o está mal. La ubicación viene del perfil
// y se puede cambiar; sin ciudad los profesionales de la zona no lo encuentran.
// Ids para unir cada título con su campo
const fieldIds = { title: useId(), description: useId() }

const { errors, touch, validate } = useFormErrors({
  category_id: () => (form.value.category_id ? undefined : 'Elegí el rubro.'),
  title: () => textError(form.value.title, { required: 'Escribí un título.', min: 5, max: LIMITS.jobTitle }),
  description: () => textError(form.value.description, { required: 'Contá qué necesitás.', min: 10, max: LIMITS.jobDescription }),
  city: () => placeError(form.value.city, 'ciudad'),
  province: () => placeError(form.value.province, 'provincia'),
  address: () => addressError(form.value.address, false)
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
  if (!(await validate())) return
  loading.value = true
  try {
    const photos = await uploadPhotos()
    const job = await jobsStore.createJob({
      client_id: auth.user.id,
      category_id: form.value.category_id,
      title: form.value.title.trim().replace(/\s+/g, ' '),
      description: form.value.description.trim(),
      urgency: form.value.urgency,
      city: form.value.city.trim() || null,
      province: form.value.province.trim() || null,
      address: form.value.address.trim() || null,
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
    <form novalidate class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-5" @submit.prevent="submit">
      <!-- Alerta límite de plan -->
      <div v-if="jobLimitReached" class="p-4 bg-amarillo/10 border border-amarillo/30 rounded-xl">
        <p class="font-semibold text-dark text-sm">Límite de trabajos alcanzado</p>
        <p class="text-xs text-azul-medio mt-1">
          Con el plan gratuito podés tener hasta {{ maxJobs }} trabajos activos simultáneos. Pasate a Premium para publicar sin límites.
        </p>
      </div>

      <!-- Rubro -->
      <div>
        <p class="text-sm font-medium text-azul-gris block mb-1">Rubro</p>
        <CategoryPicker
          v-model="form.category_id"
          :categories="jobsStore.categories"
          placeholder="¿Qué tipo de trabajo es?"
          :invalid="!!errors.category_id"
        />
        <p v-if="errors.category_id" class="text-xs text-red-500 mt-1" role="alert">{{ errors.category_id }}</p>
      </div>

      <!-- Título -->
      <div>
        <label :for="fieldIds.title" class="text-sm font-medium text-azul-gris block mb-1">Título</label>
        <AppInput
          :id="fieldIds.title"
          v-model="form.title"
          placeholder="Ej: Pérdida de agua bajo la pileta"
          :error="errors.title"
          :maxlength="LIMITS.jobTitle"
          required
          @blur="touch('title')"
        />
      </div>

      <!-- Descripción -->
      <div>
        <label :for="fieldIds.description" class="text-sm font-medium text-azul-gris block mb-1">Descripción</label>
        <AppTextarea
          :id="fieldIds.description"
          v-model="form.description"
          :rows="4"
          placeholder="Contanos qué pasó, hace cuánto, etc."
          :maxlength="LIMITS.jobDescription"
          :error="errors.description"
          required
          @blur="touch('description')"
        />
      </div>

      <!-- Fotos del inconveniente -->
      <div>
        <p class="text-sm font-medium text-azul-gris block mb-1">
          Fotos del inconveniente <span class="text-azul-medio/50 normal-case font-normal">(opcional · {{ photoFiles.length }} de {{ MAX_PHOTOS }})</span>
        </p>
        <PhotoPicker v-model="photoFiles" :max="MAX_PHOTOS" />
      </div>

      <!-- Urgencia -->
      <div>
        <p class="text-sm font-medium text-azul-gris block mb-1">Urgencia</p>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Urgencia">
          <button
            v-for="opt in urgencyPills"
            :key="opt.value"
            type="button"
            :aria-pressed="form.urgency === opt.value"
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
        <p class="text-sm font-medium text-azul-gris block mb-1">Ubicación</p>
        <LocationPicker
          v-model="form"
          :errors="{ city: errors.city, province: errors.province, address: errors.address }"
          @blur="touch"
        />
      </div>
    </form>

    <!-- Footer CTA -->
    <div class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="loading"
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

<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, onMounted, useId } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usableServices } from '@/modules/profiles/utils/planCategories'
import type { Profile } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import CategoryPicker from '@/shared/components/CategoryPicker.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import PhotoPicker from '@/shared/components/PhotoPicker.vue'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, textError } from '@/shared/utils/validation'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const MAX_PHOTOS = 3
const loading = ref(true)
const submitting = ref(false)
const pro = ref<Profile | null>(null)
const rubros = ref<{ id: string; name: string }[]>([])

type Urgency = 'urgente' | 'esta_semana' | 'flexible'
const form = ref<{ category_id: string; description: string; urgency: Urgency }>({
  category_id: '',
  description: '',
  urgency: 'flexible'
})

const photoFiles = ref<File[]>([])

const urgencyPills = [
  { value: 'urgente', label: 'Urgente' },
  { value: 'esta_semana', label: 'Esta semana' },
  { value: 'flexible', label: 'Flexible' }
] as const

onMounted(async () => {
  // Guard: la solicitud directa es Premium para el cliente. El profesional puede
  // tener cualquier plan.
  if (!auth.isPremium) {
    toast.error('El contacto directo es una función Premium.')
    router.back()
    return
  }
  const [{ data: profile }, { data: services }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', props.id).single(),
    supabase.from('professional_services').select('created_at, category:service_categories(id, name)').eq('professional_id', props.id)
  ])
  pro.value = profile as Profile
  if (!pro.value) {
    toast.error('No se encontró al profesional.')
    router.back()
    return
  }
  // Sin Premium el profesional trabaja solo en su rubro principal
  rubros.value = usableServices(services as any[], pro.value.is_premium).map(s => s.category).filter(Boolean)
  if (rubros.value.length) form.value.category_id = rubros.value[0].id
  loading.value = false
})

async function uploadPhotos(): Promise<string[]> {
  if (!photoFiles.value.length || !auth.user?.id) return []
  const urls: string[] = []
  for (let i = 0; i < photoFiles.value.length; i++) {
    const file = photoFiles.value[i]
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${auth.user.id}/${Date.now()}-${i}.${ext}`
    const { error } = await supabase.storage.from('job-photos').upload(path, file, { upsert: true })
    if (error) { console.error('No se pudo subir una foto de la solicitud (se envía sin ella):', error); continue }
    const { data } = supabase.storage.from('job-photos').getPublicUrl(path)
    urls.push(data.publicUrl)
  }
  return urls
}

const descriptionId = useId()

// Al tocar "Enviar solicitud" se marca lo que falta o está mal
const { errors, touch, validate } = useFormErrors({
  category_id: () => (form.value.category_id ? undefined : 'Elegí el rubro.'),
  description: () => textError(form.value.description, { required: 'Contale qué necesitás.', min: 10, max: LIMITS.jobDescription })
})

async function submit() {
  if (!auth.user?.id || !pro.value) return
  if (!(await validate())) return
  submitting.value = true
  try {
    const photos = await uploadPhotos()
    const catName = rubros.value.find(r => r.id === form.value.category_id)?.name ?? 'Servicio'
    const job = await jobsStore.createDirectRequest({
      client_id: auth.user.id,
      professional_id: pro.value.id,
      category_id: form.value.category_id,
      title: `Solicitud directa: ${catName}`,
      description: form.value.description.trim(),
      urgency: form.value.urgency,
      city: auth.profile?.city ?? null,
      province: auth.profile?.province ?? null,
      address: auth.profile?.address ?? null,
      latitude: auth.profile?.latitude ?? null,
      longitude: auth.profile?.longitude ?? null,
      photos
    })
    toast.success('¡Solicitud enviada! Te avisamos cuando responda.')
    router.replace(`/client/jobs/${job.id}`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar la solicitud')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Pedir presupuesto" :fallback="`/client/professionals/${id}`" />


    <AppSpinner v-if="loading" class="py-16" />

    <template v-else>
      <form novalidate class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-5" @submit.prevent="submit">
        <!-- A quién -->
        <div v-if="pro" class="flex items-center gap-3 bg-white rounded-2xl border border-azul-medio/10 p-3.5">
          <div class="w-11 h-11 rounded-full bg-azul-medio/10 flex items-center justify-center overflow-hidden shrink-0">
            <img v-if="pro.avatar_url" :src="pro.avatar_url" class="w-full h-full object-cover" alt="" />
            <span v-else class="font-bold text-azul-medio">{{ pro.full_name?.charAt(0)?.toUpperCase() }}</span>
          </div>
          <div class="min-w-0">
            <p class="text-xs text-azul-medio">Le pedís presupuesto a</p>
            <p class="font-bold text-dark text-sm truncate">{{ pro.full_name }}</p>
          </div>
        </div>

        <p class="flex gap-2 text-xs text-azul-medio bg-amarillo/10 border border-amarillo/30 rounded-xl p-3 leading-relaxed">
          <AppIcon name="mail" :size="16" class="mt-px text-amber-700" />
<span>Es un único mensaje. Describí bien el problema: el profesional responderá con un presupuesto y, si lo aceptás y abonás, se habilita el chat.</span>
        </p>

        <!-- Rubro -->
        <div v-if="rubros.length > 1">
          <p class="text-sm font-medium text-azul-gris block mb-1">Rubro</p>
          <CategoryPicker v-model="form.category_id" :categories="rubros" :invalid="!!errors.category_id" />
          <p v-if="errors.category_id" class="text-xs text-red-500 mt-1" role="alert">{{ errors.category_id }}</p>
        </div>

        <!-- Descripción -->
        <div>
          <label :for="descriptionId" class="text-sm font-medium text-azul-gris block mb-1">Descripción del problema</label>
          <AppTextarea
            :id="descriptionId"
            v-model="form.description"
            :rows="5"
            placeholder="Contale con el mayor detalle posible qué necesitás..."
            :maxlength="LIMITS.jobDescription"
            :error="errors.description"
            required
            @blur="touch('description')"
          />
        </div>

        <!-- Fotos -->
        <div>
          <p class="text-sm font-medium text-azul-gris block mb-1">
            Fotos <span class="text-azul-medio/50 normal-case font-normal">(opcional · {{ photoFiles.length }} de {{ MAX_PHOTOS }})</span>
          </p>
          <PhotoPicker v-model="photoFiles" :max="MAX_PHOTOS" />
        </div>

        <!-- Urgencia -->
        <div>
          <p class="text-sm font-medium text-azul-gris block mb-1">Urgencia</p>
          <div class="flex gap-2" role="group" aria-label="Urgencia">
            <button
              v-for="opt in urgencyPills"
              :key="opt.value"
              type="button"
              :aria-pressed="form.urgency === opt.value"
              class="px-4 py-2 rounded-button text-sm font-semibold border transition-all"
              :class="form.urgency === opt.value
                ? (opt.value === 'urgente' ? 'bg-terracota border-terracota text-white' : 'bg-azul-acero border-azul-acero text-white')
                : 'bg-white border-azul-medio/25 text-azul-medio'"
              @click="form.urgency = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </form>

      <div class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10">
        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="submitting"
          @click="submit"
        >
          <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Enviar solicitud
        </button>
      </div>
    </template>
  </div>
</template>

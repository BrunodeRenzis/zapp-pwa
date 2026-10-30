<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, onMounted } from 'vue'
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

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const MAX_PHOTOS = 2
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
const photoPreviews = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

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

function openPicker() { fileInput.value?.click() }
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
    if (error) { console.error(error); continue }
    const { data } = supabase.storage.from('job-photos').getPublicUrl(path)
    urls.push(data.publicUrl)
  }
  return urls
}

async function submit() {
  if (!auth.user?.id || !pro.value || !form.value.category_id || !form.value.description.trim()) return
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
      <form class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-5" @submit.prevent="submit">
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
          <label class="text-sm font-medium text-azul-gris block mb-1">Rubro</label>
          <CategoryPicker v-model="form.category_id" :categories="rubros" />
        </div>

        <!-- Descripción -->
        <div>
          <label class="text-sm font-medium text-azul-gris block mb-1">Descripción del problema</label>
          <textarea
            v-model="form.description"
            rows="5"
            placeholder="Contale con el mayor detalle posible qué necesitás..."
            required
            class="w-full rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero hover:border-azul-gris/40 resize-none"
          />
        </div>

        <!-- Fotos -->
        <div>
          <label class="text-sm font-medium text-azul-gris block mb-1">
            Fotos <span class="text-azul-medio/50 normal-case font-normal">(opcional · hasta {{ MAX_PHOTOS }})</span>
          </label>
          <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onPickPhotos" />
          <div class="flex flex-wrap gap-2.5">
            <button
              v-if="photoPreviews.length < MAX_PHOTOS"
              type="button"
              class="w-20 h-20 rounded-xl border-2 border-dashed border-azul-medio/30 flex flex-col items-center justify-center gap-1 text-azul-medio/60 active:scale-95 transition-transform"
              @click="openPicker"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
              </svg>
              <span class="text-[10px] font-medium">Agregar</span>
            </button>
            <div v-for="(src, i) in photoPreviews" :key="i" class="relative w-20 h-20 rounded-xl overflow-hidden border border-azul-medio/15">
              <img :src="src" class="w-full h-full object-cover" alt="" />
              <button type="button" class="absolute top-1 right-1 w-5 h-5 rounded-button bg-dark/70 text-white flex items-center justify-center" @click="removePhoto(i)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Urgencia -->
        <div>
          <label class="text-sm font-medium text-azul-gris block mb-1">Urgencia</label>
          <div class="flex gap-2">
            <button
              v-for="opt in urgencyPills"
              :key="opt.value"
              type="button"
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
          :disabled="!form.category_id || !form.description.trim() || submitting"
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

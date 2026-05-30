<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import type { CreateJobForm } from '@/modules/jobs/types'
import { URGENCY_OPTIONS } from '@/modules/jobs/types'
import LocationPicker from '@/modules/jobs/components/LocationPicker.vue'
import AppInput from '@/shared/components/AppInput.vue'
import AppSelect from '@/shared/components/AppSelect.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const { gate } = usePremiumGate()
const loading = ref(false)
const activeJobsCount = ref(0)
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

const urgencyOptions = computed(() =>
  (URGENCY_OPTIONS as unknown as { value: string; label: string }[]).map(opt =>
    opt.value === 'urgente' && !auth.planLimits.allows_urgency
      ? { ...opt, label: `${opt.label} 🔒 Premium` }
      : opt
  )
)

function handleUrgencyChange(val: string) {
  if (val === 'urgente' && !auth.planLimits.allows_urgency) {
    gate('La urgencia "Para hoy" permite que tu trabajo sea visto con prioridad por los profesionales. Disponible en el plan Premium.')
    form.value.urgency = 'flexible'
    return
  }
  form.value.urgency = val as CreateJobForm['urgency']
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
    await jobsStore.createJob({
      client_id: auth.user.id,
      category_id: form.value.category_id,
      title: form.value.title,
      description: form.value.description,
      urgency: form.value.urgency,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null,
      latitude: form.value.latitude,
      longitude: form.value.longitude
    })
    toast.success('¡Trabajo publicado! Los profesionales ya pueden verlo.')
    router.push('/client/jobs')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al publicar')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="px-4 py-6">
    <button class="flex items-center gap-1 text-azul-medio text-sm mb-5" @click="router.back()">
      ← Volver
    </button>

    <h1 class="text-xl font-bold text-dark mb-6">Publicar trabajo</h1>

    <!-- Alerta límite de plan -->
    <div v-if="jobLimitReached" class="mb-5 p-4 bg-amarillo/10 border border-amarillo/30 rounded-xl">
      <p class="font-semibold text-dark text-sm">Límite de trabajos alcanzado</p>
      <p class="text-xs text-azul-medio mt-1">
        Con el plan gratuito podés tener hasta {{ maxJobs }} trabajos activos simultáneos.
        Upgradeá a Premium para publicar sin límites.
      </p>
    </div>

    <form @submit.prevent="submit" class="flex flex-col gap-5">
      <AppSelect
        v-model="form.category_id"
        :options="categoryOptions()"
        label="Categoría"
        placeholder="Seleccioná un rubro"
        required
      />

      <AppInput
        v-model="form.title"
        label="Título"
        placeholder="Ej: Reparación de cañería en baño"
        required
      />

      <div>
        <label class="text-sm font-medium text-azul-medio block mb-1">
          Descripción <span class="text-terracota">*</span>
        </label>
        <textarea
          v-model="form.description"
          rows="4"
          placeholder="Describí el trabajo con el mayor detalle posible..."
          required
          class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>

      <AppSelect
        :model-value="form.urgency"
        :options="urgencyOptions"
        label="Urgencia"
        required
        @update:model-value="handleUrgencyChange"
      />

      <div>
        <label class="text-sm font-medium text-azul-medio block mb-2">Ubicación</label>
        <LocationPicker v-model="form" />
      </div>

      <AppButton
        type="submit"
        :loading="loading"
        :disabled="!form.category_id || !form.title || !form.description || jobLimitReached"
        full
        size="lg"
      >
        Publicar trabajo
      </AppButton>
    </form>
  </div>
</template>

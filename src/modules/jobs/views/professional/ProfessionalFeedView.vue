<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { supabase } from '@/lib/supabase'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const categoryIds = ref<string[]>([])

onMounted(async () => {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('professional_services')
    .select('category_id')
    .eq('professional_id', auth.user.id)
  categoryIds.value = (data ?? []).map(r => r.category_id)
  await jobsStore.fetchProfessionalFeed(categoryIds.value)
})
</script>

<template>
  <div class="px-4 py-6">
    <div class="mb-6">
      <h1 class="text-xl font-bold text-dark">Trabajos disponibles</h1>
      <p class="text-sm text-azul-gris">En tus rubros, {{ auth.profile?.city ?? 'tu zona' }}</p>
    </div>

    <AppSpinner v-if="jobsStore.loading" class="py-12" />

    <div v-else-if="!categoryIds.length" class="text-center py-16">
      <span class="text-6xl block mb-4">⚙️</span>
      <p class="font-semibold text-dark">No tenés rubros configurados</p>
      <p class="text-sm text-azul-gris mt-1">Agregá tus rubros desde tu perfil</p>
    </div>

    <div v-else-if="!jobsStore.jobs.length" class="text-center py-16">
      <span class="text-6xl block mb-4">🔍</span>
      <p class="font-semibold text-dark">No hay trabajos disponibles</p>
      <p class="text-sm text-azul-gris mt-1">Cuando los clientes publiquen trabajos en tus rubros, aparecerán acá</p>
    </div>

    <div v-else class="flex flex-col gap-3">
      <JobCard
        v-for="job in jobsStore.jobs"
        :key="job.id"
        :job="job"
        variant="professional"
        @click="router.push(`/professional/jobs/${job.id}`)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const jobs = useJobsStore()
const auth = useAuthStore()

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
})
</script>

<template>
  <div class="px-4 py-6">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-xl font-bold text-dark">Mis trabajos</h1>
        <p class="text-sm text-azul-gris">Hola, {{ auth.profile?.full_name?.split(' ')[0] }} 👋</p>
      </div>
      <AppButton size="sm" @click="router.push('/client/jobs/create')">
        + Publicar
      </AppButton>
    </div>

    <AppSpinner v-if="jobs.loading" class="py-12" />

    <div v-else-if="!jobs.jobs.length" class="flex flex-col items-center py-16 text-center gap-4">
      <span class="text-6xl">📋</span>
      <div>
        <p class="font-semibold text-dark">Todavía no publicaste ningún trabajo</p>
        <p class="text-sm text-azul-gris mt-1">Publicá tu primer trabajo y recibí presupuestos de profesionales</p>
      </div>
      <AppButton @click="router.push('/client/jobs/create')">Publicar trabajo</AppButton>
    </div>

    <div v-else class="flex flex-col gap-3">
      <JobCard
        v-for="job in jobs.jobs"
        :key="job.id"
        :job="job"
        variant="client"
        @click="router.push(`/client/jobs/${job.id}`)"
      />
    </div>
  </div>
</template>

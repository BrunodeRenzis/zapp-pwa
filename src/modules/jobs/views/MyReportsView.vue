<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { fetchMyReports, reportStatus, type MyReport, type ReportRole } from '@/modules/jobs/services/jobReports'
import { formatDate } from '@/shared/utils/formatters'
import { TONE_SOFT } from '@/shared/utils/tones'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppEmptyState from '@/shared/components/AppEmptyState.vue'

const route = useRoute()
const auth = useAuthStore()
const toast = useToast()

const role = computed<ReportRole>(() => (route.path.startsWith('/professional') ? 'professional' : 'client'))
const base = computed(() => `/${role.value}`)

const reports = ref<MyReport[]>([])
const loading = ref(true)

const items = computed(() => reports.value.map(r => ({ ...r, info: reportStatus(r, role.value) })))

onMounted(async () => {
  if (!auth.user?.id) return
  try {
    reports.value = await fetchMyReports(auth.user.id)
  } catch {
    toast.error('No pudimos cargar tus denuncias.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Mis denuncias" :fallback="`${base}/profile`" />

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <AppEmptyState
        v-if="!items.length"
        class="bg-white rounded-xl shadow-sm border border-azul-gris/10"
        icon="flag"
        title="No hiciste denuncias"
        text="Si tenés un problema con un trabajo, denuncialo desde el detalle del trabajo y vas a poder seguir su estado acá."
        compact
      />

      <ul v-else class="flex flex-col gap-3">
        <li v-for="r in items" :key="r.id">
          <component
            :is="r.job_id ? RouterLink : 'div'"
            :to="r.job_id ? `${base}/jobs/${r.job_id}` : undefined"
            class="block bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 transition-colors"
            :class="r.job_id ? 'hover:bg-azul-acero/5' : ''"
          >
            <div class="flex items-start justify-between gap-3">
              <h2 class="text-sm font-semibold text-dark leading-snug min-w-0 wrap-break-word">{{ r.job?.title ?? 'Denuncia sin trabajo asociado' }}</h2>
              <span class="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" :class="TONE_SOFT[r.info.tone]">
                {{ r.info.label }}
              </span>
            </div>
            <p class="text-xs text-azul-medio mt-1">Enviada el {{ formatDate(r.created_at) }} · {{ r.reason }}</p>
            <p class="text-sm text-dark leading-snug mt-2">{{ r.info.text }}</p>
          </component>
        </li>
      </ul>
    </div>
  </div>
</template>

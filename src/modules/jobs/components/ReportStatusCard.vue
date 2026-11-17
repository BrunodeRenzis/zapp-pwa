<script setup lang="ts">
import { computed } from 'vue'
import { reportStatus, type MyReport, type ReportRole } from '@/modules/jobs/services/jobReports'
import { formatDate } from '@/shared/utils/formatters'
import { TONE_SOFT } from '@/shared/utils/tones'
import AppIcon from '@/shared/components/AppIcon.vue'

const props = defineProps<{ report: MyReport; role: ReportRole }>()

const status = computed(() => reportStatus(props.report, props.role))
</script>

<template>
  <section class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4">
    <div class="flex items-center justify-between gap-3">
      <h2 class="flex items-center gap-2 text-sm font-bold text-dark">
        <AppIcon name="flag" :size="16" class="text-terracota" />
        Tu denuncia
      </h2>
      <span class="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" :class="TONE_SOFT[status.tone]">
        {{ status.label }}
      </span>
    </div>
    <p class="text-xs text-azul-medio mt-1.5">Enviada el {{ formatDate(report.created_at) }} · {{ report.reason }}</p>
    <p class="text-sm text-dark leading-snug mt-2">{{ status.text }}</p>
  </section>
</template>

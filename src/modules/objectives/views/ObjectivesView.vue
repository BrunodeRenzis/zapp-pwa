<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { ObjectiveProgress } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppCard from '@/shared/components/AppCard.vue'

const auth = useAuthStore()
const items = ref<ObjectiveProgress[]>([])
const loading = ref(true)

onMounted(async () => {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('objective_progress')
    .select('*, objective:professional_objectives(*)')
    .eq('professional_id', auth.user.id)
    .order('created_at', { ascending: false })
  items.value = (data as ObjectiveProgress[]) ?? []
  loading.value = false
})

const rewardLabel: Record<string, string> = {
  premium_week: '1 semana Premium gratis',
  boost_week: '1 semana de posicionamiento destacado',
  custom: 'Recompensa especial'
}

function progress(item: ObjectiveProgress): number {
  if (!item.objective) return 0
  const jobsPct = Math.min(item.completed_jobs / item.objective.target_jobs_count, 1)
  return Math.round(jobsPct * 100)
}
</script>

<template>
  <div class="px-4 py-6">
    <div class="mb-6">
      <h1 class="text-xl font-bold text-dark">Objetivos semanales</h1>
      <p class="text-sm text-azul-medio">Cumplí metas y ganá recompensas</p>
    </div>

    <AppSpinner v-if="loading" class="py-12" />

    <div v-else-if="!items.length" class="text-center py-16">
      <span class="text-5xl block mb-4">🎯</span>
      <p class="font-semibold text-dark">No hay objetivos activos esta semana</p>
      <p class="text-sm text-azul-medio mt-1">Volvé a revisar pronto</p>
    </div>

    <div v-else class="flex flex-col gap-4">
      <AppCard v-for="item in items" :key="item.id">
        <!-- Estado -->
        <div class="flex items-start justify-between gap-2 mb-3">
          <div>
            <p class="font-semibold text-dark text-sm leading-tight">{{ item.objective?.title }}</p>
            <p v-if="item.objective?.description" class="text-xs text-azul-medio mt-0.5">
              {{ item.objective.description }}
            </p>
          </div>
          <span
            v-if="item.is_completed"
            class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-green-100 text-green-700 shrink-0"
          >
            ✓ Completado
          </span>
        </div>

        <!-- Progreso -->
        <div class="mb-3">
          <div class="flex justify-between text-xs text-azul-medio mb-1.5">
            <span>{{ item.completed_jobs }} / {{ item.objective?.target_jobs_count }} trabajos</span>
            <span>⭐ {{ Number(item.current_avg_rating).toFixed(1) }} / {{ item.objective?.target_min_rating }}</span>
          </div>
          <div class="h-2 bg-crema-dark rounded-full overflow-hidden">
            <div
              class="h-full bg-azul-acero rounded-full transition-all duration-500"
              :style="{ width: `${progress(item)}%` }"
            />
          </div>
        </div>

        <!-- Recompensa -->
        <div class="flex items-center gap-2 pt-3 border-t border-azul-medio/15">
          <span class="text-lg">🎁</span>
          <div>
            <p class="text-xs font-semibold text-dark">Recompensa</p>
            <p class="text-xs text-azul-medio">
              {{ item.objective?.reward_description || rewardLabel[item.objective?.reward_type ?? 'custom'] }}
            </p>
          </div>
          <span v-if="item.reward_granted" class="ml-auto text-[10px] font-bold text-amarillo-dark bg-amarillo/15 px-2 py-0.5 rounded-full">
            Aplicada
          </span>
        </div>

        <!-- Vigencia -->
        <p v-if="item.objective" class="text-[10px] text-azul-medio/60 mt-2">
          Válido del {{ item.objective.week_start }} al {{ item.objective.week_end }}
        </p>
      </AppCard>
    </div>
  </div>
</template>

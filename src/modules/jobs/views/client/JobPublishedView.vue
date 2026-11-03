<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import BrandDots from '@/shared/components/BrandDots.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()

const categoryName = ref<string>('')

onMounted(async () => {
  const job = await jobsStore.fetchJob(props.id)
  categoryName.value = job?.category?.name?.toLowerCase() ?? 'tu zona'
})
</script>

<template>
  <div class="relative isolate min-h-full flex flex-col items-center justify-center px-8 py-10 text-center">
    <BrandDots />

    <!-- Check -->
    <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-6 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    </div>

    <h1 class="text-2xl font-bold text-dark mb-2">¡Trabajo publicado!</h1>
    <p class="text-sm text-azul-medio leading-relaxed max-w-xs mb-8">
      Los profesionales de {{ categoryName }} en tu zona ya pueden verlo.
      Te avisamos cuando lleguen presupuestos.
    </p>

    <div class="w-full max-w-sm flex flex-col gap-3">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
        @click="router.replace(`/client/jobs/${id}`)"
      >
        Ver mi solicitud
      </button>
      <button
        class="w-full bg-white border border-terracota text-terracota font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] hover:bg-terracota/5"
        @click="router.replace('/client/jobs')"
      >
        Volver al inicio
      </button>
    </div>
  </div>
</template>

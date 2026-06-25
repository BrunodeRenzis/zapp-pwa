<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import StarRating from '@/shared/components/StarRating.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const loading = ref(true)
const submitting = ref(false)
const rating = ref(5)
const comment = ref('')
const tags = ref<string[]>([])
const allTags = ['Pago puntual', 'Buena comunicación', 'Flexible']

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const clientName = computed(() => (job.value?.client as any)?.full_name ?? 'Cliente')

function toggleTag(t: string) {
  tags.value = tags.value.includes(t) ? tags.value.filter(x => x !== t) : [...tags.value, t]
}

async function submit() {
  if (!auth.user?.id || !job.value?.client_id || !rating.value) return
  submitting.value = true
  try {
    const tagsPrefix = tags.value.length ? `[${tags.value.join(' · ')}] ` : ''
    const { error } = await supabase.from('reviews').insert({
      job_id: job.value.id,
      reviewer_id: auth.user.id,
      reviewed_id: job.value.client_id,
      rating: rating.value,
      comment: (tagsPrefix + comment.value.trim()).trim() || null
    })
    if (error) throw new Error(error.message)
    router.replace('/professional/review-sent')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar la reseña')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <header class="sticky top-0 z-20 bg-azul-acero text-white px-4 py-3.5 flex items-center gap-3 shrink-0">
      <button class="text-amarillo active:scale-90 transition-transform" @click="router.back()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <h1 class="text-lg font-bold">Calificar al cliente</h1>
    </header>

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job" class="min-h-0 flex-1 overflow-y-auto px-5 py-6 flex flex-col items-center">
      <!-- Cliente -->
      <div class="w-16 h-16 rounded-full bg-terracota flex items-center justify-center text-2xl font-bold text-white mb-3">
        {{ clientName.charAt(0)?.toUpperCase() }}
      </div>
      <h2 class="text-lg font-bold text-dark">{{ clientName }}</h2>
      <p class="text-xs text-azul-medio mb-6">{{ job.category?.name }} · {{ job.city }}</p>

      <h3 class="text-base font-bold text-azul-acero mb-3">¿Cómo fue trabajar con el cliente?</h3>
      <StarRating v-model="rating" size="lg" class="mb-6" />

      <!-- Tags -->
      <div class="flex flex-wrap justify-center gap-2 mb-6">
        <button
          v-for="t in allTags"
          :key="t"
          type="button"
          class="px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all"
          :class="tags.includes(t) ? 'bg-terracota border-terracota text-white' : 'bg-white border-azul-medio/25 text-azul-medio'"
          @click="toggleTag(t)"
        >
          {{ t }}
        </button>
      </div>

      <!-- Comentario -->
      <div class="w-full">
        <label class="text-sm font-semibold text-dark block mb-2">Comentario <span class="text-azul-medio/60 font-normal">(opcional)</span></label>
        <textarea
          v-model="comment"
          rows="4"
          placeholder="Contá cómo fue la experiencia..."
          class="w-full rounded-xl border border-azul-medio/25 bg-white px-3.5 py-3 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>
    </div>

    <!-- CTA -->
    <div v-if="!loading" class="shrink-0 px-5 py-4 bg-crema border-t border-azul-medio/10 pb-safe">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="!rating || submitting"
        @click="submit"
      >
        <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Enviar reseña
      </button>
    </div>
  </div>
</template>

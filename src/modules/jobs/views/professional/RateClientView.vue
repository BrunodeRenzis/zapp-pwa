<script setup lang="ts">
import { ref, computed, onMounted, useId } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import StarRating from '@/shared/components/StarRating.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { LIMITS } from '@/shared/utils/validation'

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
const commentId = useId()

// Cada trabajo se califica una sola vez: si ya lo calificó (por ejemplo al finalizarlo),
// se muestra lo que puso en vez del formulario.
const existingReview = ref<{ rating: number; comment: string | null } | null>(null)

async function loadExistingReview() {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('reviews')
    .select('rating, comment')
    .eq('job_id', props.id)
    .eq('reviewer_id', auth.user.id)
    .limit(1)
    .maybeSingle()
  existingReview.value = data
}

onMounted(async () => {
  await Promise.all([jobsStore.fetchJob(props.id), loadExistingReview()])
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const clientName = computed(() => (job.value?.client as any)?.full_name ?? 'Cliente')
const clientFirstName = computed(() => clientName.value.split(' ')[0])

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
    // 23505 = ya había una reseña suya de este trabajo (por ejemplo, desde otra pestaña)
    if (error?.code === '23505') {
      await loadExistingReview()
      toast.info(`Ya habías calificado a ${clientFirstName.value} en este trabajo.`)
      return
    }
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
  <div class="h-full flex flex-col">
    <AppSubHeader title="Calificar al cliente" fallback="/professional/quotes" />


    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job" class="min-h-0 flex-1 overflow-y-auto px-5 py-6 flex flex-col items-center">
      <!-- Cliente -->
      <div class="w-16 h-16 rounded-full bg-terracota flex items-center justify-center text-2xl font-bold text-white mb-3">
        {{ clientName.charAt(0)?.toUpperCase() }}
      </div>
      <h2 class="text-lg font-bold text-dark">{{ clientName }}</h2>
      <p class="text-xs text-azul-medio mb-6">{{ job.category?.name }} · {{ job.city }}</p>

      <!-- Ya lo calificó: se ve lo que puso -->
      <template v-if="existingReview">
        <h3 class="text-base font-bold text-azul-acero mb-3">Ya calificaste a {{ clientFirstName }}</h3>
        <StarRating :model-value="existingReview.rating" readonly size="lg" class="mb-5" />
        <p
          v-if="existingReview.comment"
          class="w-full rounded-md border border-azul-medio/15 bg-white px-4 py-3 text-sm text-azul-gris"
        >
          {{ existingReview.comment }}
        </p>
        <p class="mt-4 text-center text-xs text-azul-medio">Cada trabajo se califica una sola vez.</p>
      </template>

      <template v-else>
      <h3 class="text-base font-bold text-azul-acero mb-3">¿Cómo fue trabajar con el cliente?</h3>
      <StarRating v-model="rating" size="lg" class="mb-6" />

      <!-- Tags -->
      <div class="flex flex-wrap justify-center gap-2 mb-6">
        <button
          v-for="t in allTags"
          :key="t"
          type="button"
          class="px-3.5 py-1.5 rounded-button text-sm font-medium border transition-all"
          :class="tags.includes(t) ? 'bg-terracota border-terracota text-white' : 'bg-white border-azul-medio/25 text-azul-medio'"
          @click="toggleTag(t)"
        >
          {{ t }}
        </button>
      </div>

      <!-- Comentario -->
      <div class="w-full">
        <label :for="commentId" class="text-sm font-medium text-azul-gris block mb-1">Comentario <span class="text-azul-medio/60 font-normal">(opcional)</span></label>
        <AppTextarea
          :id="commentId"
          v-model="comment"
          :rows="4"
          placeholder="Contá cómo fue la experiencia..."
          :maxlength="LIMITS.reviewComment"
        />
      </div>
      </template>
    </div>

    <!-- CTA -->
    <div v-if="!loading" class="shrink-0 px-5 py-4 bg-crema border-t border-azul-medio/10">
      <button
        v-if="existingReview"
        class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
        @click="router.replace(`/professional/jobs/${props.id}`)"
      >
        Volver al trabajo
      </button>
      <button
        v-else
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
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

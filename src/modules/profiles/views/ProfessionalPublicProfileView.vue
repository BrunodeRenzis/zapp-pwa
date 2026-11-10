<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { timeAgo, formatCurrency } from '@/shared/utils/formatters'
import type { Profile, PortfolioItem, Certifications } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppSection from '@/shared/components/AppSection.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'
import CertificationsCarousel from '@/modules/profiles/components/CertificationsCarousel.vue'
import { usableServices } from '@/modules/profiles/utils/planCategories'
import { approvalsExpired } from '@/modules/profiles/utils/certifications'
import FavoriteButton from '@/modules/favorites/components/FavoriteButton.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'

interface ReviewRow {
  rating: number
  comment: string | null
  created_at: string
  reviewer?: { full_name: string }
}

const props = defineProps<{ id: string }>()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const { gate } = usePremiumGate()

const profile = ref<Profile | null>(null)
const portfolioItems = ref<PortfolioItem[]>([])
const categories = ref<string[]>([])
const reviews = ref<ReviewRow[]>([])
const loading = ref(true)

const certifications = ref<Certifications[]>([])
const allCategories = ref<{ id: string; name: string }[]>([])
const usableCategoryIds = ref<Set<string>>(new Set())

const fromJob = computed(() => route.query.fromJob as string | undefined)
const quoteId = computed(() => route.query.q as string | undefined)
const activeQuoteAmount = ref<number | null>(null)

const isClientView = computed(() => router.currentRoute.value.path.startsWith('/client'))

// "Volver" sin historial (se entró por un link): a Buscar o a Inicio según el rol
const backFallback = computed(() => (isClientView.value ? '/client/search' : '/professional/feed'))

// Verificado, salvo que se le hayan vencido todas las acreditaciones aprobadas
// (la tarea diaria de la base le saca la verificación; acá se ve apenas vence)
const showVerified = computed(() => profile.value?.is_verified === true && !approvalsExpired(certifications.value))

const firstName = computed(() => profile.value?.full_name?.trim().split(/\s+/)[0] ?? '')

// Debajo del nombre: título y ciudad; sin título, sus rubros
const headerSubtitle = computed(() => {
  const p = profile.value
  if (!p) return ''
  const what = p.professional_title || categories.value.join(' · ') || 'Profesional'
  return p.city ? `${what} · ${p.city}` : what
})

const certificationCategories = computed(() => {
  const seen = new Map<string, { id: string; name: string }>()

  for (const cert of certifications.value) {
    if (!cert.category_id || seen.has(cert.category_id)) continue
    seen.set(cert.category_id, {
      id: cert.category_id,
      name: allCategories.value.find(c => c.id === cert.category_id)?.name ?? 'Sin rubro'
    })
  }

  return Array.from(seen.values())
})

function setCertifications(data: Certifications[]) {
  certifications.value = data.filter(c =>
    profile.value?.is_premium || !c.category_id || usableCategoryIds.value.has(c.category_id)
  )
}

async function refetchCertifications() {
  const { data, error } = await supabase
    .from('certifications')
    .select('*')
    .eq('professional_id', props.id)
    .eq('is_checked', true)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (error) throw error
  setCertifications((data ?? []) as Certifications[])
}

useLiveRefresh(
  () => [{ table: 'certifications', filter: `professional_id=eq.${props.id}` }],
  refetchCertifications
)

onMounted(async () => {
  const [profileRes, portfolioRes, catsRes, reviewsRes, certsRes, allCatsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', props.id).single(),
    supabase
      .from('portfolio_items')
      .select('*, job:jobs(id, title, category:service_categories(name), client:profiles!jobs_client_id_fkey(full_name))')
      .eq('professional_id', props.id)
      .eq('is_visible', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('professional_services')
      .select('created_at, category:service_categories(id, name)')
      .eq('professional_id', props.id),
    supabase
      .from('reviews')
      .select('rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(full_name)')
      .eq('reviewed_id', props.id)
      .order('created_at', { ascending: false })
      .limit(10),
    // Solo certificaciones aprobadas: revisadas por el backoffice y activas
    supabase
      .from('certifications')
      .select('*')
      .eq('professional_id', props.id)
      .eq('is_checked', true)
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    supabase.from('service_categories').select('id, name')
  ])

  profile.value = profileRes.data as Profile
  portfolioItems.value = (portfolioRes.data ?? []) as PortfolioItem[]
  // Sin Premium se muestra solo su rubro principal (y sus acreditaciones)
  const services = usableServices(catsRes.data as { created_at: string; category: { id: string; name: string } | null }[] | null, profile.value?.is_premium)
  categories.value = services.map(s => s.category?.name).filter(Boolean) as string[]
  const usableIds = new Set(
    services.map(s => s.category?.id).filter((id): id is string => !!id)
  )
  reviews.value = ((reviewsRes.data ?? []) as any[]).map(r => ({
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    reviewer: Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer
  }))

  allCategories.value = (allCatsRes.data ?? []) as { id: string; name: string }[]
  usableCategoryIds.value = usableIds
  setCertifications((certsRes.data ?? []) as Certifications[])

  // Si vengo desde un presupuesto, traigo el monto para el banner
  if (quoteId.value) {
    const { data: q } = await supabase.from('job_quotes').select('amount').eq('id', quoteId.value).maybeSingle()
    activeQuoteAmount.value = q?.amount ?? null
  }
  loading.value = false
})

function continueToPayment() {
  if (fromJob.value && quoteId.value) {
    router.push(`/client/jobs/${fromJob.value}/confirm/${quoteId.value}`)
  }
}

function portfolioTitle(item: PortfolioItem): string {
  return item.job?.title || item.job?.category?.name || 'Trabajo'
}
// "Electricista · 4 fotos"
function portfolioMeta(item: PortfolioItem): string {
  const photos = item.before_photos.length + item.after_photos.length
  return [item.job?.category?.name, `${photos} foto${photos === 1 ? '' : 's'}`].filter(Boolean).join(' · ')
}
function portfolioThumb(item: PortfolioItem): string | null {
  return item.before_photos[0] ?? item.after_photos[0] ?? null
}
function goToDetail(item: PortfolioItem) {
  const base = isClientView.value ? '/client' : '/professional'
  router.push(`${base}/professionals/${props.id}/portfolio/${item.id}`)
}

function contactDirect() {
  if (!auth.isPremium) {
    gate('El contacto directo te permite pedirle un presupuesto a este profesional sin publicar el trabajo. Es una función Premium.')
    return
  }
  router.push(`/client/professionals/${props.id}/request`)
}
</script>

<template>
  <!-- Mismo orden que Mi perfil del profesional (es lo que ven los clientes):
       encabezado → Sobre … → Acreditaciones → Trabajos realizados → Reseñas -->
  <div class="h-full flex flex-col">
    <AppSubHeader title-tag="p" title="Perfil del profesional" :fallback="backFallback">
      <template v-if="profile && auth.isClient" #action>
        <FavoriteButton :professional-id="profile.id" />
      </template>
    </AppSubHeader>

    <AppSpinner v-if="loading" class="py-16" />

    <!-- Bloqueado por el backoffice: no se muestra ni se le puede pedir presupuesto -->
    <AppEmptyState
      v-else-if="profile?.is_blocked"
      icon="lock"
      title="Este profesional no está disponible"
      text="Por ahora no podés ver su perfil ni pedirle presupuestos."
    />

    <template v-else-if="profile">
      <div class="flex-1 min-h-0 overflow-y-auto px-4 py-6 flex flex-col gap-6">
        <!-- Encabezado: foto, nombre (verificado, PRO) y título; a la derecha, la calificación -->
        <div class="flex items-center gap-3">
          <div class="w-16 h-16 rounded-full bg-terracota/20 text-terracota flex items-center justify-center text-2xl font-bold overflow-hidden shrink-0">
            <img v-if="profile.avatar_url" :src="profile.avatar_url" class="w-full h-full object-cover" alt="" />
            <template v-else>{{ profile.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <h1 class="text-xl font-bold text-dark leading-tight line-clamp-2 break-words">{{ profile.full_name }}</h1>
              <VerifiedIcon v-if="showVerified" class="w-4 h-4 shrink-0 text-azul-acero" aria-label="Profesional verificado" />
            </div>
            <p class="text-sm text-azul-medio leading-snug line-clamp-2 break-words">{{ headerSubtitle }}</p>
            <PremiumBadge v-if="profile.is_premium" label="PRO" sr-text="Profesional Premium" class="mt-1" />
          </div>
          <div class="shrink-0 text-right">
            <template v-if="profile.rating_count">
              <p class="text-lg font-bold text-dark leading-tight">
                <AppIcon name="star" :size="16" filled class="inline-block text-amarillo align-[-2px]" /> {{ Number(profile.rating_avg ?? 0).toFixed(1) }}
              </p>
              <p class="text-xs text-azul-medio">
                {{ profile.rating_count }} reseña{{ profile.rating_count === 1 ? '' : 's' }}
              </p>
            </template>
            <p v-else class="text-xs text-azul-medio">Sin reseñas<br />todavía</p>
          </div>
        </div>

        <!-- Sobre …: descripción y rubros -->
        <AppSection v-if="profile.description || categories.length" :title="`Sobre ${firstName || 'el profesional'}`">
          <AppCard class="flex flex-col gap-3">
            <p v-if="profile.description" class="text-sm text-azul-medio-dark leading-relaxed whitespace-pre-line">
              {{ profile.description }}
            </p>
            <div v-if="categories.length" class="flex flex-wrap gap-1.5">
              <span
                v-for="cat in categories"
                :key="cat"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-azul-acero/10 text-azul-acero text-xs font-semibold"
              >
                <CategoryIcon :name="cat" :size="13" />
                {{ cat }}
              </span>
            </div>
          </AppCard>
        </AppSection>

        <AppSection title="Acreditaciones">
          <AppCard v-if="!certifications.length">
            <p class="text-sm text-azul-medio text-center py-2">
              {{ firstName || 'Este profesional' }} todavía no tiene acreditaciones verificadas.
            </p>
          </AppCard>
          <CertificationsCarousel
            v-else
            :certifications="certifications"
            :categories="certificationCategories"
          />
        </AppSection>

        <AppSection title="Trabajos realizados">
          <AppCard :padding="false" class="overflow-hidden">
            <div v-if="!portfolioItems.length" class="text-center px-6 py-6">
              <span class="w-11 h-11 mx-auto mb-2 rounded-full bg-azul-acero/10 text-azul-acero flex items-center justify-center">
                <AppIcon name="camera" :size="20" />
              </span>
              <p class="text-sm text-azul-medio">{{ firstName || 'Este profesional' }} todavía no tiene trabajos en su galería.</p>
            </div>
            <ul v-else class="divide-y divide-azul-gris/10">
              <li v-for="item in portfolioItems" :key="item.id">
                <button
                  type="button"
                  class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-crema/50 transition-colors"
                  @click="goToDetail(item)"
                >
                  <span class="w-14 h-14 overflow-hidden shrink-0 bg-crema text-azul-medio/40 flex items-center justify-center">
                    <img v-if="portfolioThumb(item)" :src="portfolioThumb(item)!" class="w-full h-full object-cover" :alt="portfolioTitle(item)" />
                    <AppIcon v-else name="camera" :size="20" />
                  </span>
                  <span class="block flex-1 min-w-0">
                    <span class="block text-sm font-semibold text-dark leading-tight truncate">{{ portfolioTitle(item) }}</span>
                    <span class="block text-xs text-azul-medio mt-0.5">{{ portfolioMeta(item) }}</span>
                  </span>
                  <AppIcon name="chevron-right" :size="18" class="text-azul-medio/50 shrink-0" />
                </button>
              </li>
            </ul>
          </AppCard>
        </AppSection>

        <AppSection title="Reseñas">
          <AppCard :padding="false" class="overflow-hidden">
            <AppEmptyState v-if="!reviews.length" icon="star" title="Todavía no tiene reseñas" compact />
            <template v-else>
              <!-- Resumen -->
              <div class="flex items-center gap-3 px-4 py-3.5 border-b border-azul-gris/10">
                <p class="text-3xl font-bold text-dark leading-none">{{ Number(profile.rating_avg ?? 0).toFixed(1) }}</p>
                <div>
                  <p class="flex gap-0.5" :aria-label="`${Number(profile.rating_avg ?? 0).toFixed(1)} de 5`">
                    <AppIcon v-for="n in 5" :key="n" name="star" :size="16" :filled="n <= Math.round(profile.rating_avg ?? 0)" :class="n <= Math.round(profile.rating_avg ?? 0) ? 'text-amarillo' : 'text-azul-medio/25'" />
                  </p>
                  <p class="text-xs text-azul-medio mt-1">
                    {{ profile.rating_count ?? reviews.length }} reseña{{ (profile.rating_count ?? reviews.length) === 1 ? '' : 's' }}
                    <template v-if="(profile.rating_count ?? 0) > reviews.length"> · las {{ reviews.length }} más recientes</template>
                  </p>
                </div>
              </div>
              <ul class="divide-y divide-azul-gris/10">
                <li v-for="(r, i) in reviews" :key="i" class="px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-sm font-semibold text-dark truncate">{{ r.reviewer?.full_name ?? 'Cliente' }}</p>
                    <p class="shrink-0 flex gap-0.5" :aria-label="`${r.rating} de 5`">
                      <AppIcon v-for="n in 5" :key="n" name="star" :size="12" :filled="n <= Math.round(r.rating)" :class="n <= Math.round(r.rating) ? 'text-amarillo' : 'text-azul-medio/25'" />
                    </p>
                  </div>
                  <p v-if="r.comment" class="text-sm text-azul-medio-dark leading-relaxed mt-1">{{ r.comment }}</p>
                  <p class="text-[11px] text-azul-medio mt-1">{{ timeAgo(r.created_at) }}</p>
                </li>
              </ul>
            </template>
          </AppCard>
        </AppSection>
      </div>

      <!-- Abajo (cliente): seguir con el presupuesto elegido o pedir uno -->
      <div v-if="isClientView && quoteId" class="shrink-0 px-4 py-3 bg-crema border-t border-azul-medio/10 flex items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="text-xs text-azul-medio truncate">Presupuesto de {{ profile.full_name }}</p>
          <p class="text-lg font-bold text-dark leading-tight">
            {{ activeQuoteAmount != null ? formatCurrency(activeQuoteAmount) : '' }}
          </p>
        </div>
        <AppButton variant="secondary" @click="continueToPayment">Continuar</AppButton>
      </div>

      <div v-else-if="isClientView" class="shrink-0 px-4 py-3 bg-crema border-t border-azul-medio/10">
        <AppButton variant="secondary" size="lg" full @click="contactDirect">
          <AppIcon name="message" :size="18" />
          Pedir presupuesto
          <PremiumBadge v-if="!auth.isPremium" />
        </AppButton>
      </div>
    </template>

    <AppEmptyState v-else icon="user" title="No se encontró el perfil del profesional" />
  </div>
</template>

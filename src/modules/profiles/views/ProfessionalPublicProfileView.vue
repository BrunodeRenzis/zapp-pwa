<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import { timeAgo, formatCurrency } from '@/shared/utils/formatters'
import type { Profile, PortfolioItem, Certifications } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppCard from '@/shared/components/AppCard.vue'
import ArrowIcon from '@/assets/icons/ArrowIcon.vue'
import AlertIcon from '@/assets/icons/AlertIcon.vue'
import CertificationIcon from '@/assets/icons/CertificationIcon.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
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
const toast = useToast()
const { gate } = usePremiumGate()

const profile = ref<Profile | null>(null)
const portfolioItems = ref<PortfolioItem[]>([])
const categories = ref<string[]>([])
const reviews = ref<ReviewRow[]>([])
const loading = ref(true)

const certifications = ref<Certifications[]>([])
const allCategories = ref<{ id: string; name: string }[]>([])
const selectedCategoryId = ref<string | null>(null)

const fromJob = computed(() => route.query.fromJob as string | undefined)
const quoteId = computed(() => route.query.q as string | undefined)
const activeQuoteAmount = ref<number | null>(null)

const isClientView = computed(() => router.currentRoute.value.path.startsWith('/client'))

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

const filteredCertifications = computed(() => {
  if (!selectedCategoryId.value) return certifications.value
  return certifications.value.filter(c => c.category_id === selectedCategoryId.value)
})

function selectCategory(catId: string) {
  selectedCategoryId.value = catId
}

function isCertificationExpired(certification: Certifications): boolean {
  if (certification.is_expired) return true
  if (!certification.expiration_date) return false

  const [year, month, day] = certification.expiration_date.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return false

  const expiration = new Date(year, month - 1, day)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return today > expiration
}

function formatCertDate(value: string | null): string {
  if (!value) return '—'
  const [year, month, day] = value.slice(0, 10).split('-')
  if (!year || !month || !day) return value
  return `${day}-${month}-${year}`
}

function certificationType(certification: Certifications): string {
  if (certification.accreditation_type === 'Otro') {
    return certification.accreditation_type_other || 'Otro'
  }
  return certification.accreditation_type || '—'
}

function certificationInstitution(certification: Certifications): string {
  if (certification.issuing_institution === 'Otro') {
    return certification.issuing_institution_other || 'Otro'
  }
  return certification.issuing_institution || '—'
}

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
      .select('category:service_categories(name)')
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
  categories.value = (catsRes.data ?? []).map((s: any) => s.category?.name).filter(Boolean)
  reviews.value = ((reviewsRes.data ?? []) as any[]).map(r => ({
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    reviewer: Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer
  }))

  allCategories.value = (allCatsRes.data ?? []) as { id: string; name: string }[]
  certifications.value = (certsRes.data ?? []) as Certifications[]
  selectedCategoryId.value = certificationCategories.value[0]?.id ?? null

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
  const d = item as any
  const category = d.job?.category?.name ?? ''
  const client = d.job?.client?.full_name ?? ''
  if (category && client) return `${category} — ${client}`
  return category || d.job?.title || 'Trabajo'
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
  if (!profile.value?.is_premium) {
    toast.error('Este profesional todavía no acepta solicitudes directas.')
    return
  }
  router.push(`/client/professionals/${props.id}/request`)
}
</script>

<template>
  <div class="relative min-h-full">
    <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-button active:scale-95 transition-all mt-4 ml-4" @click="router.back()">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      Volver
    </button>

    <AppSpinner v-if="loading" class="py-16" />

    <template v-else-if="profile">
      <div class="px-4 pt-4 pb-28">
        <div class="flex items-center gap-4 mb-4">
          <div class="w-16 h-16 rounded-full bg-azul-medio/10 flex items-center justify-center shrink-0 overflow-hidden">
            <img v-if="profile.avatar_url" :src="profile.avatar_url" class="w-full h-full object-cover" alt="" />
            <span v-else class="text-2xl font-bold text-azul-medio">{{ profile.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</span>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <h1 class="text-xl font-bold text-dark leading-tight">{{ profile.full_name }}</h1>
              <VerifiedIcon
                v-if="profile.is_verified === true"
                class="w-4 h-4 shrink-0 text-azul-acero"
              />
              <PremiumBadge v-if="profile.is_premium" label="PRO" sr-text="Profesional Premium" />
            </div>
            <p class="text-sm text-azul-medio">
              {{ profile.professional_title }}<span v-if="profile.city"> · {{ profile.city }}</span>
            </p>
            <div class="flex items-center gap-1 text-sm mt-0.5">
              <span class="text-amarillo">★</span>
              <span class="font-semibold text-dark">{{ Number(profile.rating_avg ?? 0).toFixed(1) }}</span>
              <span class="text-azul-medio text-xs">· {{ profile.rating_count ?? 0 }} reseñas</span>
            </div>
          </div>
          <!-- Favoritos: solo para clientes -->
          <FavoriteButton v-if="auth.isClient" :professional-id="profile.id" />
        </div>

        <div v-if="categories.length" class="flex flex-wrap gap-2 mb-4">
          <span
            v-for="cat in categories"
            :key="cat"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-azul-medio/15 text-xs font-medium text-dark"
          >
            <CategoryIcon :name="cat" class="text-terracota" />
            {{ cat }}
          </span>
        </div>

        <p v-if="profile.description" class="text-sm text-azul-medio leading-relaxed mb-6">
          {{ profile.description }}
        </p>

        <h2 class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio mb-2">Acreditaciones</h2>
        <div v-if="!certifications.length" class="text-sm text-azul-medio/70 bg-crema/60 rounded-xl py-6 text-center mb-6">
          {{ profile.full_name }} todavía no tiene acreditaciones verificadas.
        </div>
        <div v-else class="mb-6">
          <!-- Filtro por rubro -->
          <div v-if="certificationCategories.length" class="flex flex-wrap gap-2 mb-1">
            <button
              v-for="cat in certificationCategories"
              :key="cat.id"
              type="button"
              class="mb-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all"
              :class="selectedCategoryId === cat.id
                ? 'bg-terracota text-white border-terracota'
                : 'bg-white text-azul-medio border-azul-medio/25 hover:border-terracota/50'"
              @click="selectCategory(cat.id)"
            >
              {{ cat.name }}
            </button>
          </div>

          <Swiper
            :key="selectedCategoryId ?? 'all'"
            :modules="[Pagination]"
            :pagination="filteredCertifications.length > 1 ? { clickable: true } : false"
            :space-between="16"
            :slides-per-view="1"
            class="certifications-swiper"
            :class="filteredCertifications.length > 1 ? 'pb-8' : ''"
          >
            <SwiperSlide v-for="certification in filteredCertifications" :key="certification.id">
              <AppCard :padding="false">
                <div class="relative">
                  <div class="p-4">
                    <div class="flex items-center justify-between mb-3">
                      <span class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-700">
                        Acreditación aprobada
                      </span>
                    </div>

                    <div class="flex text-center gap-3 flex-col mb-2">
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Tipo de acreditación</strong>:</p>
                        <p>{{ certificationType(certification) }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Organismo emisor</strong>:</p>
                        <p>{{ certificationInstitution(certification) }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Titulo otorgado</strong>:</p>
                        <p>{{ certification.professional_title }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2" v-if="certification.registration_number">
                        <p><strong>Numero de matricula</strong>:</p>
                        <p>{{ certification.registration_number }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2" v-if="certification.professional_category_number">
                        <p><strong>Categoría del profesional</strong>:</p>
                        <p>{{ certification.professional_category_number }}</p>
                      </div>
                      <div class="flex flex-col justify-start align-start gap-2" v-if="certification.issuing_date || certification.expiration_date">
                        <p class="text-left"><strong>Vigencia de la acreditación</strong>:</p>
                        <p class="text-left">{{ `Desde ${formatCertDate(certification.issuing_date)}, hasta ${formatCertDate(certification.expiration_date)}` }}</p>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 text-center gap-2">
                      <a
                        v-if="certification.verification_link"
                        :href="certification.verification_link"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="bg-terracota hover:bg-terracota/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-center"
                      >
                        Ir al registro institucional <ArrowIcon class="w-[10px]" />
                      </a>
                      <a
                        v-if="certification.license_url"
                        :href="certification.license_url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="bg-azul-acero hover:bg-azul-acero/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-end"
                      >
                        Ver matricula <CertificationIcon class="w-[20px]" />
                      </a>
                    </div>
                  </div>

                  <!-- Overlay si la acreditación venció -->
                  <div
                    v-if="isCertificationExpired(certification)"
                    class="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/60 backdrop-blur-sm rounded-xl"
                  >
                    <AlertIcon />
                    <p class="text-red-600"><strong>La acreditación expiró.</strong></p>
                  </div>
                </div>
              </AppCard>
            </SwiperSlide>
          </Swiper>
        </div>

        <h2 class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio mb-2">Galería de trabajos</h2>
        <div v-if="!portfolioItems.length" class="text-sm text-azul-medio/70 bg-crema/60 rounded-xl py-6 text-center mb-6">
          {{ profile.full_name }} todavía no tiene trabajos en su galería.
        </div>
        <div v-else class="flex gap-3 overflow-x-auto scrollbar-hide pb-1 mb-6">
          <button
            v-for="item in portfolioItems"
            :key="item.id"
            type="button"
            class="shrink-0 w-32 text-left active:scale-[0.98] transition-transform"
            @click="goToDetail(item)"
          >
            <div class="w-32 h-28 rounded-xl overflow-hidden bg-crema border border-azul-medio/15">
              <img v-if="portfolioThumb(item)" :src="portfolioThumb(item)!" class="w-full h-full object-cover" alt="" />
              <div v-else class="w-full h-full flex items-center justify-center text-azul-medio/40 text-2xl">📷</div>
            </div>
            <p class="text-xs text-dark font-medium mt-1.5 leading-tight truncate">{{ portfolioTitle(item) }}</p>
          </button>
        </div>

        <h2 class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio mb-2">Reseñas</h2>
        <div v-if="!reviews.length" class="text-sm text-azul-medio/70 bg-crema/60 rounded-xl py-6 text-center">
          Todavía no tiene reseñas.
        </div>
        <div v-else class="flex flex-col gap-2.5">
          <div
            v-for="(r, i) in reviews"
            :key="i"
            class="bg-white rounded-xl border border-azul-medio/10 p-3.5 shadow-[0_1px_3px_rgba(30,42,53,0.06)]"
          >
            <div class="flex items-center justify-between mb-1">
              <p class="font-semibold text-dark text-sm">{{ r.reviewer?.full_name ?? 'Cliente' }}</p>
              <span class="text-xs font-semibold text-dark"><span class="text-amarillo">★</span> {{ r.rating.toFixed(1) }}</span>
            </div>
            <p v-if="r.comment" class="text-sm text-azul-medio leading-relaxed">"{{ r.comment }}"</p>
            <p class="text-[10px] text-azul-medio/50 mt-1">{{ timeAgo(r.created_at) }}</p>
          </div>
        </div>
      </div>

      <div v-if="isClientView && quoteId" class="fixed bottom-[60px] left-1/2 -translate-x-1/2 w-full max-w-md px-4 py-3 bg-terracota text-white flex items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="text-xs/none opacity-90">Presupuesto de {{ profile.full_name }}</p>
          <p class="font-bold text-lg leading-tight">
            {{ activeQuoteAmount != null ? formatCurrency(activeQuoteAmount) : '' }}
          </p>
        </div>
        <button
          class="shrink-0 bg-white text-azul-acero font-semibold px-5 py-2.5 rounded-button active:scale-95 transition-transform"
          @click="continueToPayment"
        >
          Continuar
        </button>
      </div>

      <div v-else-if="isClientView" class="fixed bottom-[60px] left-1/2 -translate-x-1/2 w-full max-w-md px-4 py-3 bg-crema/95 backdrop-blur border-t border-azul-medio/10">
        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          @click="contactDirect"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          Contactar / Pedir presupuesto
          <PremiumBadge v-if="!auth.isPremium" />
        </button>
      </div>
    </template>

    <div v-else class="text-center py-16 text-azul-medio text-sm">
      No se encontró el perfil del profesional
    </div>
  </div>
</template>
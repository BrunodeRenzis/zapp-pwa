<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { ServiceCategory, PortfolioItem, Certifications } from '@/types/database'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import ArrowIcon from '@/assets/icons/ArrowIcon.vue'
import AlertIcon from '@/assets/icons/AlertIcon.vue'
import CertificationIcon from '@/assets/icons/CertificationIcon.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'
import CreateCertificationModal from '../components/CreateCertificationModal.vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()
const { gate } = usePremiumGate()
const router = useRouter()

const loading = ref(false)
const loadingCats = ref(true)
const loadingPortfolio = ref(true)
const togglingId = ref<string | null>(null)
const allCategories = ref<ServiceCategory[]>([])
const myCategories = ref<string[]>([])
const portfolioItems = ref<PortfolioItem[]>([])
const professionalCertifications = ref<Certifications[]>([])
const professionalActiveCategories = ref<ServiceCategory[]>([])
const selectedCategoryId = ref<string | null>(null)
const showCertificationModal = ref(false)

// TODO Agregar validaciones a los campos

const filteredCertifications = computed(() => {
  if (!selectedCategoryId.value) return professionalCertifications.value
  return professionalCertifications.value.filter(
    c => c.category_id === selectedCategoryId.value
  )
})

const certificationCategories = computed(() => {
  const categories = new Map<string, ServiceCategory>()

  professionalActiveCategories.value.forEach(cat => categories.set(cat.id, cat))
  professionalCertifications.value.forEach(cert => {
    const category = allCategories.value.find(item => item.id === cert.category_id)
    if (category) categories.set(category.id, category)
  })

  return Array.from(categories.values())
})

const visibleCertificationCategories = computed(() => {
  if (auth.isPremium) return certificationCategories.value
  return certificationCategories.value.slice(0, 1)
})

const visibleMyCategories = computed(() => {
  if (auth.isPremium) return myCategories.value
  return myCategories.value.slice(0, auth.planLimits.max_professional_categories)
})

// Estado de verificación del perfil del profesional, según is_verified:
// null / undefined (todavía no revisado por el backoffice) → "En proceso de verificación"
// true → perfil verificado (se muestra el ícono)
// false → "Perfil rechazado"
const verificationState = computed<'pending' | 'verified' | 'rejected'>(() => {
  const isVerified = auth.profile?.is_verified
  if (isVerified === true) return 'verified'
  if (isVerified === false) return 'rejected'
  return 'pending'
})

function reviewState(certification: Certifications): 'pending' | 'approved' | 'rejected' {
  if (!certification.is_checked) return 'pending'
  return certification.is_active ? 'approved' : 'rejected'
}

function reviewStateLabel(certification: Certifications): string {
  const state = reviewState(certification)
  if (state === 'approved') return 'Acreditación aprobada'
  if (state === 'rejected') return 'Acreditación rechazada'
  return 'En proceso de revisión'
}

function reviewStateClasses(certification: Certifications): string {
  const state = reviewState(certification)
  if (state === 'approved') return 'bg-green-100 text-green-700'
  if (state === 'rejected') return 'bg-red-100 text-red-700'
  return 'bg-gray-200 text-gray-600'
}

const form = ref({
  full_name: auth.profile?.full_name ?? '',
  phone: auth.profile?.phone ?? '',
  city: auth.profile?.city ?? '',
  province: auth.profile?.province ?? '',
  address: auth.profile?.address ?? '',
  professional_title: auth.profile?.professional_title ?? '',
  description: auth.profile?.description ?? ''
})

watch(() => auth.profile, (p) => {
  if (p) {
    form.value = {
      full_name: p.full_name ?? '',
      phone: p.phone ?? '',
      city: p.city ?? '',
      province: p.province ?? '',
      address: p.address ?? '',
      professional_title: p.professional_title ?? '',
      description: p.description ?? ''
    }
  }
})

function syncSelectedCategory() {
  if (!certificationCategories.value.length) {
    selectedCategoryId.value = null
    return
  }

  const hasCurrentSelection = selectedCategoryId.value && certificationCategories.value.some(c => c.id === selectedCategoryId.value)
  if (!hasCurrentSelection) {
    selectedCategoryId.value = certificationCategories.value[0].id
  }
}

/**
 * Formatea una fecha de cadena al formato utilizado en latinoamérica.
 * @param dateString - La fecha en formato de cadena.
 * @returns La fecha formateada o null si no es válida.
 */
function setDateFormat(dateString: string | null): string | null {
  if (!dateString) return null
  const date = new Date(dateString)
  const day = (date.getDate() + 1).toString().padStart(2, '0')
  const month = (date.getMonth() + 1).toString().padStart(2, '0') // Los meses en JavaScript van de 0 a 11
  const year = date.getFullYear()
  return `${day}-${month}-${year}`
}

/**
 * arrCertifications: Array de certificaciones del profesional
 * Verifica si una o mas certificaciones de un profesional estan vencidas o no.
 * En caso de estarlo, entonces actualiza el campo is_expired a true en la tabla certifications
 * o viceversa.
 */
function isCertificationExpired(arrCertifications:Array<Certifications>) {
  const today = new Date()
  arrCertifications.map(cert => {
    const expirationDateData = cert.expiration_date?.split("-")
    const year = expirationDateData ? parseInt(expirationDateData[0]) : null
    const month = expirationDateData ? parseInt(expirationDateData[1]) - 1 : null // resto 1 porque los meses en JavaScript van de 0 a 11
    const day = expirationDateData ? parseInt(expirationDateData[2]) : null
    const expirationDate = new Date(year ?? 0, month ?? 0, day ?? 0)

    if (today >= expirationDate) {
      cert.is_expired = true
    } else {
      cert.is_expired = false
    }
  })
}

onMounted(async () => {
  const [{ data: cats }, { data: myServs }, { data: portfolio }, { data: certification }, { data: activeCats }] = await Promise.all([
    supabase.from('service_categories').select('*').eq('is_active', true).order('name'),
    supabase.from('professional_services')
      .select('category_id')
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: true }), // orden cronológico: el primero = rubro principal
    supabase
      .from('portfolio_items')
      .select(`
        *,
        job:jobs(
          id, title,
          category:service_categories(name),
          client:profiles!jobs_client_id_fkey(full_name)
        )
      `)
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: false }),
    supabase.from('certifications').select('*').eq('professional_id', auth.user!.id),
    supabase.from('professional_services')
      .select('*, category:service_categories(id, name)')
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: true })
  ])

  allCategories.value = cats ?? []
  myCategories.value = (myServs ?? []).map(s => s.category_id)
  portfolioItems.value = (portfolio as PortfolioItem[]) ?? []
  professionalCertifications.value = (certification as Certifications[]) ?? []
  loadingCats.value = false
  loadingPortfolio.value = false
  professionalActiveCategories.value = (activeCats ?? [])
    .map(s => s.category)
    .filter(Boolean) as ServiceCategory[]

  syncSelectedCategory()
  isCertificationExpired(professionalCertifications.value)
})

async function toggleCategory(catId: string) {
  if (!auth.user?.id) return
  if (myCategories.value.includes(catId)) {
    await supabase.from('professional_services')
      .delete().eq('professional_id', auth.user.id).eq('category_id', catId)
    myCategories.value = myCategories.value.filter(c => c !== catId)
  } else {
    const maxCats = auth.planLimits.max_professional_categories
    if (!auth.isPremium && myCategories.value.length >= maxCats) {
      gate(`Con el plan gratuito podés ofrecer solo ${maxCats} categoría de servicio. Con Premium desbloqueás hasta 10 rubros simultáneos.`)
      return
    }
    await supabase.from('professional_services')
      .insert({ professional_id: auth.user.id, category_id: catId })
    myCategories.value = [...myCategories.value, catId]
  }
}

async function save() {
  loading.value = true
  try {
    await updateProfile({
      full_name: form.value.full_name,
      phone: form.value.phone || null,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null,
      professional_title: form.value.professional_title || null,
      description: form.value.description || null
    })
  } finally {
    loading.value = false
  }
}

function portfolioTitle(item: PortfolioItem): string {
  const d = item as any
  const category = d.job?.category?.name ?? ''
  const client = d.job?.client?.full_name ?? ''
  if (category && client) return `${category} — ${client}`
  return category || d.job?.title || 'Trabajo sin título'
}

function portfolioThumb(item: PortfolioItem): string | null {
  return item.before_photos[0] ?? item.after_photos[0] ?? null
}

function goToDetail(item: PortfolioItem) {
  router.push(`/professional/professionals/${auth.user!.id}/portfolio/${item.id}`)
}

async function toggleVisibility(item: PortfolioItem) {
  if (!auth.isPremium) {
    gate('Ocultá los trabajos que no querés mostrar o sus comentarios. Esta función está disponible en el plan Premium.')
    return
  }
  togglingId.value = item.id
  const newValue = !item.is_visible
  const { error } = await supabase
    .from('portfolio_items')
    .update({ is_visible: newValue })
    .eq('id', item.id)
  if (!error) {
    const idx = portfolioItems.value.findIndex(p => p.id === item.id)
    if (idx !== -1) portfolioItems.value[idx] = { ...portfolioItems.value[idx], is_visible: newValue }
  }
  togglingId.value = null
}

function selectCategory(catId: string) {
  selectedCategoryId.value = catId
}

async function refetchCertifications() {
  const [{ data: certificationsData }, { data: activeCats }, { data: myServs }] = await Promise.all([
    supabase.from('certifications').select('*').eq('professional_id', auth.user!.id),
    supabase.from('professional_services')
      .select('*, category:service_categories(id, name)')
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: true }),
    supabase.from('professional_services')
      .select('category_id')
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: true })
  ])

  professionalCertifications.value = (certificationsData as Certifications[]) ?? []

  professionalActiveCategories.value = (activeCats ?? [])
    .map(s => s.category)
    .filter(Boolean) as ServiceCategory[]

  myCategories.value = (myServs ?? []).map(s => s.category_id)

  syncSelectedCategory()
}

function handleAddCertificationClick() {
  if (!auth.isPremium) {
    gate('Agregar certificaciones para rubros adicionales es una función Premium. Actualizá tu plan para certificarte en todos tus rubros.')
    return
  }
  showCertificationModal.value = true
}
</script>

<template>
  <!-- TODO Agregar logica de expiracion de certificaciones -->
  
  <div class="px-4 py-6">
    <div class="flex items-center gap-4 mb-6">
      <div class="w-16 h-16 rounded-full bg-terracota/20 flex items-center justify-center text-2xl font-bold text-terracota">
        {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
      </div>
      <div>
        <div class="flex items-center gap-1.5">
          <h1 class="text-xl font-bold text-dark">{{ auth.profile?.full_name }}</h1>
          <VerifiedIcon
            v-if="auth.profile?.role === 'professional' && verificationState === 'verified'"
            class="w-4 h-4 shrink-0 text-azul-acero"
          />
        </div>
        <p class="text-sm text-azul-medio">{{ auth.profile?.professional_title }}</p>
        <p class="text-xs text-azul-medio/60">DNI {{ auth.profile?.dni }}</p>
        <span
          v-if="auth.profile?.role === 'professional' && verificationState === 'pending'"
          class="inline-block text-[10px] font-semibold text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full mt-1"
        >
          En proceso de verificación
        </span>
        <span
          v-else-if="auth.profile?.role === 'professional' && verificationState === 'rejected'"
          class="inline-block text-[10px] font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full mt-1"
        >
          Perfil rechazado
        </span>
      </div>
    </div>

    <!-- Datos de la acreditacion del profesional -->

    <div class="mb-5">
      <h2 class="text-sm font-semibold text-dark mb-2">Acreditaciones del profesional</h2>

      <div>
        <button
          v-for="cat in visibleCertificationCategories"
          role="button"
          :key="cat.id"
          class="mb-2"
          :class="[
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            selectedCategoryId === cat.id
              ? 'bg-terracota text-white border-terracota'
              : 'bg-white text-azul-medio border-azul-medio/25 hover:border-terracota/50'
          ]"
          @click="selectCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>

      <div> 
        <Swiper
        v-if="filteredCertifications.length > 1"
        :modules="[Pagination]"
        :pagination="{ clickable: true }"
        :space-between="16"
        :slides-per-view="1"
        class="certifications-swiper pb-8"
        >
        <!-- TODO Crear componentes solo para las tarjetas de acreditación y tambien para indicar que expiró -->
          <SwiperSlide v-for="certification in filteredCertifications" :key="certification.id">
            <AppCard :padding="false">
              <div class="p-4" v-if="!certification.is_expired">
                <div class="flex items-center justify-between mb-3">
                  <span
                    class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full"
                    :class="reviewStateClasses(certification)"
                  >
                    {{ reviewStateLabel(certification) }}
                  </span>
                </div>
                <div class="flex text-center gap-3 flex-col mb-2">
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Tipo de acreditación</strong>:</p>
                    <p>{{ certification.accreditation_type || certification.accreditation_type_other }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Organismo emisor</strong>:</p>
                    <p>{{ certification.issuing_institution || certification.issuing_institution_other }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Titulo otorgado</strong>:</p>
                    <p>{{ certification.professional_title }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2" v-if="certification?.registration_number">
                    <p><strong>Numero de matricula</strong>:</p>
                    <p>{{ certification.registration_number }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2" v-if="certification?.professional_category_number">
                    <p><strong>Categoría del profesional</strong>:</p>
                    <p>{{ certification.professional_category_number }}</p>
                  </div>
                  <div class="flex flex-col justify-start align-start gap-2" v-if="certification?.issuing_date || certification?.expiration_date">
                    <p class="text-left"><strong>Vigencia de la acreditación</strong>:</p>
                    <p class="text-left">{{ `Desde ${certification.issuing_date}, hasta ${certification.expiration_date}` }}</p>
                  </div>
                </div>
                <div class="grid grid-cols-1 text-center gap-2">
                  <a v-if="certification.verification_link" :href="certification.verification_link" class="bg-terracota hover:bg-terracota/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-center">Ir al registro institucional <ArrowIcon class="w-[10px]" /></a>
                  <a :href="certification.license_url" class="bg-azul-acero hover:bg-azul-acero/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-end">Ver matricula <CertificationIcon class="w-[20px]" /></a>
                </div>
              </div>
              <div v-else>
                <div class="flex flex-col relative">
                  <div class="p-4">
                    <div class="flex items-center justify-between mb-3">
                      <span
                        class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full"
                        :class="reviewStateClasses(certification)"
                      >
                        {{ reviewStateLabel(certification) }}
                      </span>
                    </div>
                    <div class="flex text-center gap-3 flex-col mb-2">
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Tipo de acreditación</strong>:</p>
                        <p>{{ certification.accreditation_type || certification.accreditation_type_other }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Organismo emisor</strong>:</p>
                        <p>{{ certification.issuing_institution || certification.issuing_institution_other }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2">
                        <p><strong>Titulo otorgado</strong>:</p>
                        <p>{{ certification.professional_title }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2" v-if="certification?.registration_number">
                        <p><strong>Numero de matricula</strong>:</p>
                        <p>{{ certification.registration_number }}</p>
                      </div>
                      <div class="flex flex-row justify-start gap-2" v-if="certification?.professional_category_number">
                        <p><strong>Categoría del profesional</strong>:</p>
                        <p>{{ certification.professional_category_number }}</p>
                      </div>
                      <div class="flex flex-col justify-start align-start gap-2" v-if="certification?.issuing_date || certification?.expiration_date">
                        <p class="text-left"><strong>Vigencia de la acreditación</strong>:</p>
                        <p class="text-left">{{ `Desde ${setDateFormat(certification.issuing_date)}, hasta ${setDateFormat(certification.expiration_date)}` }}</p>
                      </div>
                    </div>
                    <div class="grid grid-cols-1 text-center gap-2">
                      <a v-if="certification.verification_link" :href="certification.verification_link" class="bg-terracota hover:bg-terracota/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-center">Ir al registro institucional <ArrowIcon class="w-[10px]" /></a>
                      <a :href="certification.license_url" class="bg-azul-acero hover:bg-azul-acero/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-end">Ver matricula <CertificationIcon class="w-[20px]" /></a>
                    </div>
                  </div>
                  <div class="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-sm rounded-xl flex flex-col justify-center">
                    <AlertIcon/>
                    <p class="text-red-600"><strong>La acreditación expiró.</strong></p>
                  </div>
                </div>
              </div>
            </AppCard>
          </SwiperSlide>
        </Swiper>
        <AppCard v-else-if="filteredCertifications.length === 1"
        v-for="certification in filteredCertifications" :key="certification.id" :padding="false">
          <div class="p-4" v-if="!certification.is_expired">
            <div class="flex items-center justify-between mb-3">
              <span
                class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full"
                :class="reviewStateClasses(certification)"
              >
                {{ reviewStateLabel(certification) }}
              </span>
            </div>
            <div class="flex text-center gap-3 flex-col mb-2">
              <div class="flex flex-row justify-start gap-2">
                <p><strong>Tipo de acreditación</strong>:</p>
                <p>{{ certification.accreditation_type || certification.accreditation_type_other }}</p>
              </div>
              <div class="flex flex-row justify-start gap-2">
                <p><strong>Organismo emisor</strong>:</p>
                <p>{{ certification.issuing_institution || certification.issuing_institution_other }}</p>
              </div>
              <div class="flex flex-row justify-start gap-2">
                <p><strong>Titulo otorgado</strong>:</p>
                <p>{{ certification.professional_title }}</p>
              </div>
              <div class="flex flex-row justify-start gap-2" v-if="certification?.registration_number">
                <p><strong>Numero de matricula</strong>:</p>
                <p>{{ certification.registration_number }}</p>
              </div>
              <div class="flex flex-row justify-start gap-2" v-if="certification?.professional_category_number">
                <p><strong>Categoría del profesional</strong>:</p>
                <p>{{ certification.professional_category_number }}</p>
              </div>
              <div class="flex flex-col justify-start align-start gap-2" v-if="certification?.issuing_date || certification?.expiration_date">
                <p class="text-left"><strong>Vigencia de la acreditación</strong>:</p>
                <p class="text-left">{{ `Desde ${setDateFormat(certification.issuing_date)}, hasta ${setDateFormat(certification.expiration_date)}` }}</p>
              </div>
            </div>
            <div class="grid grid-cols-1 text-center gap-2">
              <a v-if="certification.verification_link" :href="certification.verification_link" class="bg-terracota hover:bg-terracota/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-center">Ir al registro institucional <ArrowIcon class="w-[10px]" /></a>
              <a :href="certification.license_url" class="bg-azul-acero hover:bg-azul-acero/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-end">Ver matricula <CertificationIcon class="w-[20px]" /></a>
            </div>
          </div>
          <div v-else>
            <div class="flex flex-col relative">
              <div class="p-4">
                <div class="flex items-center justify-between mb-3">
                  <span
                    class="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full"
                    :class="reviewStateClasses(certification)"
                  >
                    {{ reviewStateLabel(certification) }}
                  </span>
                </div>
                <div class="flex text-center gap-3 flex-col mb-2">
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Tipo de acreditación</strong>:</p>
                    <p>{{ certification.accreditation_type || certification.accreditation_type_other }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Organismo emisor</strong>:</p>
                    <p>{{ certification.issuing_institution || certification.issuing_institution_other }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2">
                    <p><strong>Titulo otorgado</strong>:</p>
                    <p>{{ certification.professional_title }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2" v-if="certification?.registration_number">
                    <p><strong>Numero de matricula</strong>:</p>
                    <p>{{ certification.registration_number }}</p>
                  </div>
                  <div class="flex flex-row justify-start gap-2" v-if="certification?.professional_category_number">
                    <p><strong>Categoría del profesional</strong>:</p>
                    <p>{{ certification.professional_category_number }}</p>
                  </div>
                  <div class="flex flex-col justify-start align-start gap-2" v-if="certification?.issuing_date || certification?.expiration_date">
                    <p class="text-left"><strong>Vigencia de la acreditación</strong>:</p>
                    <p class="text-left">{{ `Desde ${setDateFormat(certification.issuing_date)}, hasta ${setDateFormat(certification.expiration_date)}` }}</p>
                  </div>
                </div>
                <div class="grid grid-cols-1 text-center gap-2">
                  <a v-if="certification.verification_link" :href="certification.verification_link" class="bg-terracota hover:bg-terracota/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-center">Ir al registro institucional <ArrowIcon class="w-[10px]" /></a>
                  <a :href="certification.license_url" class="bg-azul-acero hover:bg-azul-acero/90 rounded-sm text-white p-[5px] flex flex-row justify-between items-end">Ver matricula <CertificationIcon class="w-[20px]" /></a>
                </div>
              </div>
              <div class="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-sm rounded-xl flex flex-col justify-center">
                <AlertIcon/>
                <p class="text-red-600"><strong>La acreditación expiró.</strong></p>
              </div>
            </div>
          </div>
        </AppCard>
      </div>
      <button class="w-full flex items-center justify-center gap-2 mt-3 py-2.5 px-4 rounded-lg bg-azul-acero hover:bg-azul-acero/90 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98]" role="button"  @click="handleAddCertificationClick">Agregar una certificacion</button>
    </div>

    <!-- Stats -->
    <AppCard class="mb-5">
      <div class="grid grid-cols-3 divide-x divide-azul-medio/20 text-center">
        <div>
          <p class="text-xl font-bold text-dark">⭐ {{ Number(auth.profile?.rating_avg ?? 0).toFixed(1) }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Calificación</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.rating_count ?? 0 }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Reseñas</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.cancelled_jobs_count ?? 0 }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Cancelados</p>
        </div>
      </div>
    </AppCard>

    <!-- Mis ganancias -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">Mis ganancias</p>
          <p class="text-xs text-azul-medio mt-0.5">Saldo, pagos en garantía y retiros</p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline"
          @click="router.push('/professional/earnings')"
        >
          Ver →
        </button>
      </div>
    </AppCard>

    <!-- Invitá y ganá -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">🎁 Invitá y ganá</p>
          <p class="text-xs text-azul-medio mt-0.5">Un trabajo sin comisión por cada invitado que complete un trabajo</p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline shrink-0 ml-3"
          @click="router.push('/professional/referrals')"
        >
          Invitar →
        </button>
      </div>
    </AppCard>

    <!-- Mi plan -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">Mi plan</p>
          <p class="text-xs text-azul-medio mt-0.5">
            {{ auth.isPremium ? '⚡ Premium activo' : 'Gratuito · 1 rubro máximo' }}
          </p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline"
          @click="router.push('/professional/plans')"
        >
          {{ auth.isPremium ? 'Ver plan' : 'Mejorar plan →' }}
        </button>
      </div>
    </AppCard>

    <!-- Rubros -->
    <div class="mb-5">
      <h2 class="text-sm font-semibold text-dark mb-2">Mis rubros</h2>
      <AppSpinner v-if="loadingCats" size="sm" />
      <div v-else class="flex flex-wrap gap-2">
        <button
          v-for="cat in allCategories"
          :key="cat.id"
          type="button"
          :class="[
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            visibleMyCategories.includes(cat.id)
              ? 'bg-terracota text-white border-terracota'
              : 'bg-white text-azul-medio border-azul-medio/25 hover:border-terracota/50'
          ]"
          @click="toggleCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
    </div>

    <!-- Formulario -->
    <form @submit.prevent="save" class="flex flex-col gap-4 mb-6">
      <AppInput v-model="form.full_name" label="Nombre completo" required />
      <AppInput v-model="form.professional_title" label="Título profesional" />
      <AppInput v-model="form.phone" label="Teléfono" type="tel" />
      <div class="grid grid-cols-2 gap-3">
        <AppInput v-model="form.city" label="Ciudad" />
        <AppInput v-model="form.province" label="Provincia" />
      </div>
      <AppInput v-model="form.address" label="Dirección" />
      <div>
        <label class="text-sm font-medium text-azul-medio block mb-1">Descripción</label>
        <textarea
          v-model="form.description"
          rows="3"
          placeholder="Contá tu experiencia..."
          class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>
    </form>

    <!-- Galería de trabajos -->
    <div class="mb-6">
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-base font-semibold text-dark">Mis trabajos realizados</h2>
        <span class="text-xs text-azul-medio">{{ portfolioItems.length }} publicados</span>
      </div>

      <AppSpinner v-if="loadingPortfolio" size="sm" />

      <div v-else-if="!portfolioItems.length" class="text-center py-10 bg-crema/60 rounded-xl">
        <span class="text-3xl block mb-2">🗂️</span>
        <p class="text-sm font-medium text-dark">Todavía no tenés trabajos en tu galería</p>
        <p class="text-xs text-azul-medio mt-1">Los trabajos se agregarán desde el backoffice</p>
      </div>

      <div v-else class="flex flex-col gap-3">
        <div
          v-for="item in portfolioItems"
          :key="item.id"
          :class="[
            'flex items-center gap-3 bg-white rounded-xl border p-3 transition-all',
            item.is_visible ? 'border-azul-medio/20' : 'border-azul-medio/10 opacity-60'
          ]"
        >
          <!-- Zona clickeable → detalle -->
          <button
            type="button"
            class="flex items-center gap-3 flex-1 min-w-0 text-left active:scale-[0.98] transition-transform"
            @click="goToDetail(item)"
          >
            <!-- Thumbnail -->
            <div class="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-crema">
              <img
                v-if="portfolioThumb(item)"
                :src="portfolioThumb(item)!"
                class="w-full h-full object-cover"
                :alt="portfolioTitle(item)"
              />
              <div v-else class="w-full h-full flex items-center justify-center text-azul-medio/40 text-xl">
                📷
              </div>
            </div>

            <!-- Info -->
            <div class="flex-1 min-w-0">
              <p :class="['font-semibold text-sm leading-tight truncate', item.is_visible ? 'text-dark' : 'text-azul-medio/60 line-through']">
                {{ portfolioTitle(item) }}
              </p>
              <p class="text-xs text-azul-medio mt-0.5">
                {{ item.before_photos.length + item.after_photos.length }}
                foto{{ item.before_photos.length + item.after_photos.length !== 1 ? 's' : '' }}
              </p>
              <span
                v-if="!item.is_visible"
                class="inline-block text-[10px] font-semibold text-azul-medio/70 bg-azul-medio/10 px-2 py-0.5 rounded-full mt-0.5"
              >
                Oculto
              </span>
            </div>
          </button>

          <!-- Toggle visibilidad (Premium) -->
          <button
            type="button"
            :disabled="togglingId === item.id"
            :title="item.is_visible ? 'Ocultar trabajo' : 'Mostrar trabajo'"
            :class="[
              'shrink-0 p-2 rounded-lg transition-colors',
              item.is_visible
                ? 'text-azul-medio/50 hover:text-azul-medio hover:bg-azul-medio/8'
                : 'text-terracota/60 hover:text-terracota hover:bg-terracota/8'
            ]"
            @click="toggleVisibility(item)"
          >
            <svg v-if="togglingId === item.id" class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
            <!-- Ojo abierto -->
            <svg v-else-if="item.is_visible" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            <!-- Ojo tachado -->
            <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
              <line x1="1" y1="1" x2="23" y2="23"/>
            </svg>
          </button>

          <!-- Flecha detalle -->
          <span class="text-azul-medio/40 text-lg shrink-0 pointer-events-none">›</span>
        </div>
      </div>
    </div>

    <AppButton :loading="loading" full @click="save">Guardar cambios</AppButton>

    <AppButton variant="danger" full class="mt-4" @click="logout">
      Cerrar sesión
    </AppButton>

    <CreateCertificationModal
    v-model="showCertificationModal"
    :categories="allCategories"
    @created="refetchCertifications"
    />
  </div>
</template>
<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { ServiceCategory, PortfolioItem, Certifications } from '@/types/database'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import AppInput from '@/shared/components/AppInput.vue'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, onlyLetters, onlyPhone, fullNameError, phoneError, placeError, addressError, textError } from '@/shared/utils/validation'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppCollapsible from '@/shared/components/AppCollapsible.vue'
import AppMenuRow from '@/shared/components/AppMenuRow.vue'
import AppSection from '@/shared/components/AppSection.vue'
import { useToast } from '@/shared/composables/useToast'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'
import CategoryPicker from '@/shared/components/CategoryPicker.vue'
import ProfileAvatar from '@/modules/profiles/components/ProfileAvatar.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'
import CreateCertificationModal from '../components/CreateCertificationModal.vue'
import CertificationsCarousel from '../components/CertificationsCarousel.vue'
import { approvalsExpired } from '../utils/certifications'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()
const { gate } = usePremiumGate()
const router = useRouter()
const route = useRoute()
// Se llegó desde el aviso "Completá tu perfil" de Inicio
const completar = computed(() => route.query.completar === '1')
const toast = useToast()

const loading = ref(false)
// El formulario de datos arranca plegado para no ocupar toda la pantalla
// (salvo que se venga a completar el título o la descripción que faltan)
const editOpen = ref(
  route.query.completar === '1' &&
  (!auth.profile?.professional_title?.trim() || !auth.profile?.description?.trim())
)
const loadingCats = ref(true)
const loadingPortfolio = ref(true)
const togglingId = ref<string | null>(null)
const allCategories = ref<ServiceCategory[]>([])
const myCategories = ref<string[]>([])
const portfolioItems = ref<PortfolioItem[]>([])
const professionalCertifications = ref<Certifications[]>([])
const professionalActiveCategories = ref<ServiceCategory[]>([])
const showCertificationModal = ref(false)
// Acreditación rechazada que se está reemplazando (null = alta normal)
const replacingCertification = ref<Certifications | null>(null)
watch(showCertificationModal, open => {
  if (!open) replacingCertification.value = null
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

// Rubros que cargó siendo Premium y que, con el plan gratuito, quedan pausados:
// no aparece en ellos (Buscar, su perfil, su Inicio) hasta que vuelva a Premium
const pausedCategories = computed(() =>
  myCategories.value.filter(id => !visibleMyCategories.value.includes(id))
)

// Estado de verificación del perfil del profesional, según is_verified:
// null / undefined (todavía no revisado por el backoffice) → "En proceso de verificación"
// true → perfil verificado (se muestra el ícono)
// false → "Perfil rechazado"
// Además, si se le vencieron todas las acreditaciones aprobadas y no subió la
// renovada → "Acreditación vencida" (en la base deja de estar verificado)
const verificationState = computed<'pending' | 'verified' | 'rejected' | 'expired'>(() => {
  const isVerified = auth.profile?.is_verified
  if (isVerified === false) return 'rejected'
  if (approvalsExpired(professionalCertifications.value)) return 'expired'
  if (isVerified === true) return 'verified'
  return 'pending'
})

function profileToForm() {
  const p = auth.profile
  return {
    full_name: p?.full_name ?? '',
    phone: p?.phone ?? '',
    city: p?.city ?? '',
    province: p?.province ?? '',
    address: p?.address ?? '',
    professional_title: p?.professional_title ?? '',
    description: p?.description ?? ''
  }
}

const form = ref(profileToForm())

// Mismas reglas que al registrarse. Cada campo muestra su error al salir de él o al guardar.
const { errors, touch, validate, reset: resetErrors } = useFormErrors({
  full_name: () => fullNameError(form.value.full_name),
  phone: () => phoneError(form.value.phone),
  city: () => placeError(form.value.city, 'ciudad'),
  province: () => placeError(form.value.province, 'provincia'),
  address: () => addressError(form.value.address),
  professional_title: () => textError(form.value.professional_title, { max: LIMITS.professionalTitle }),
  description: () => textError(form.value.description, { max: LIMITS.profileDescription })
})
const tidy = (v: string) => v.trim().replace(/\s+/g, ' ')

// El perfil se recarga solo (tiempo real / al volver a la app): mientras el
// usuario está editando no se le pisa lo que escribió
watch(() => auth.profile, (p) => {
  if (p && !editOpen.value) form.value = profileToForm()
})

// Descarta lo que se editó y vuelve a plegar
function cancelEdit() {
  form.value = profileToForm()
  resetErrors()
  editOpen.value = false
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

  // Desde el aviso de Inicio ("Verificá tu perfil") se baja directo a Acreditaciones
  if (route.query.seccion === 'acreditaciones') {
    await nextTick()
    document.getElementById('acreditaciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})

// Debajo del nombre: su título profesional o, si no cargó uno, sus rubros
const headerSubtitle = computed(() =>
  auth.profile?.professional_title ||
  allCategories.value.filter(c => visibleMyCategories.value.includes(c.id)).map(c => c.name).join(' · ') ||
  'Profesional'
)

// Llegó al máximo de rubros de su plan (en el gratuito, 1)
const catLimitReached = computed(() =>
  myCategories.value.length >= auth.planLimits.max_professional_categories
)

// Los que todavía puede sumar (el desplegable "Agregar otro rubro")
const availableCategories = computed(() =>
  allCategories.value.filter(c => !myCategories.value.includes(c.id))
)
// Rubros que ofrece, en el orden en que los cargó (los pausados también)
const myCategoryList = computed(() =>
  myCategories.value
    .map(id => allCategories.value.find(c => c.id === id))
    .filter((c): c is ServiceCategory => !!c)
)

function gateCategories() {
  const maxCats = auth.planLimits.max_professional_categories
  gate(`Con el plan gratuito podés ofrecer solo ${maxCats} rubro${maxCats === 1 ? '' : 's'}. Con Premium podés sumar hasta 10 rubros.`)
}

async function refetchProfessionalCategories() {
  if (!auth.user?.id) return

  const { data, error } = await supabase
    .from('professional_services')
    .select('category_id, category:service_categories(*)')
    .eq('professional_id', auth.user.id)
    .order('created_at', { ascending: true })

  if (error) {
    toast.error('No pudimos actualizar tus rubros.')
    return
  }

  myCategories.value = (data ?? []).map(service => service.category_id)
  professionalActiveCategories.value = (data ?? [])
    .flatMap(service => service.category ?? []) as ServiceCategory[]
}

async function toggleCategory(catId: string) {
  if (!auth.user?.id) return
  // Pausado: se conserva para cuando vuelva a Premium (tocarlo no lo borra)
  if (pausedCategories.value.includes(catId)) {
    const name = allCategories.value.find(c => c.id === catId)?.name ?? 'Este rubro'
    gate(`${name} está pausado porque se venció tu Premium. Con el plan gratuito ofrecés solo tu rubro principal; volvé a Premium para reactivarlo.`)
    return
  }
  if (myCategories.value.includes(catId)) {
    const { error } = await supabase.from('professional_services')
      .delete().eq('professional_id', auth.user.id).eq('category_id', catId)
    if (error) {
      toast.error('No pudimos quitar el rubro.')
      return
    }
    myCategories.value = myCategories.value.filter(c => c !== catId)
  } else {
    if (catLimitReached.value) {
      if (auth.isPremium) {
        toast.error(`Llegaste al máximo de ${auth.planLimits.max_professional_categories} rubros de tu plan.`)
      } else {
        gateCategories()
      }
      return
    }
    const { error } = await supabase.from('professional_services')
      .insert({ professional_id: auth.user.id, category_id: catId })
    if (error) {
      toast.error('No pudimos agregar el rubro.')
      return
    }
    myCategories.value = [...myCategories.value, catId]
  }

  await refetchProfessionalCategories()
}

async function save() {
  if (!(await validate())) return
  loading.value = true
  try {
    await updateProfile({
      full_name: tidy(form.value.full_name),
      phone: tidy(form.value.phone) || null,
      city: tidy(form.value.city) || null,
      province: tidy(form.value.province) || null,
      address: tidy(form.value.address) || null,
      professional_title: tidy(form.value.professional_title) || null,
      description: form.value.description.trim() || null
    })
    editOpen.value = false
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos guardar los cambios.')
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

async function refetchCertifications() {
  const [{ data: certificationsData, error }] = await Promise.all([
    supabase.from('certifications').select('*').eq('professional_id', auth.user!.id),
    refetchProfessionalCategories()
  ])

  if (error) throw error
  professionalCertifications.value = (certificationsData as Certifications[]) ?? []
}

useLiveRefresh(
  () => auth.user?.id
    ? [{ table: 'certifications', filter: `professional_id=eq.${auth.user.id}` }]
    : [],
  refetchCertifications
)

function handleAddCertificationClick() {
  replacingCertification.value = null
  showCertificationModal.value = true
}

// Volver a subir una acreditación rechazada: el modal se abre con sus datos
function openReplaceModal(certification: Certifications) {
  replacingCertification.value = certification
  showCertificationModal.value = true
}
</script>

<template>
  <!-- Orden: quién sos → Mi actividad → Mi perfil profesional (lo que ven los
       clientes) → Mi cuenta → salir. La separación entre bloques la da este
       contenedor (gap-6), no cada bloque. -->
  <div class="px-4 py-6 flex flex-col gap-6">
    <!-- Encabezado: foto, nombre (y verificación) y rubro; a la derecha, la calificación -->
    <div class="flex items-center gap-3">
      <ProfileAvatar
        :name="auth.profile?.full_name"
        :url="auth.profile?.avatar_url"
        :highlight="completar && !auth.profile?.avatar_url"
      />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5 min-w-0">
          <h1 class="text-xl font-bold text-dark leading-tight line-clamp-2 break-words">{{ auth.profile?.full_name }}</h1>
          <VerifiedIcon v-if="verificationState === 'verified'" class="w-4 h-4 shrink-0" />
        </div>
        <p class="text-sm text-azul-medio truncate">{{ headerSubtitle }}</p>
        <span
          v-if="verificationState === 'pending'"
          class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-azul-medio/10 text-azul-medio-dark"
        >
          En proceso de verificación
        </span>
        <span
          v-else-if="verificationState === 'rejected'"
          class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-700"
        >
          Perfil rechazado
        </span>
        <span
          v-else-if="verificationState === 'expired'"
          class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-700"
        >
          Acreditación vencida
        </span>
      </div>
      <div class="shrink-0 text-right">
        <template v-if="auth.profile?.rating_count">
          <p class="text-lg font-bold text-dark leading-tight">
            <AppIcon name="star" :size="16" filled class="inline-block text-amarillo align-[-2px]" /> {{ Number(auth.profile.rating_avg ?? 0).toFixed(1) }}
          </p>
          <p class="text-xs text-azul-medio">
            {{ auth.profile.rating_count }} reseña{{ auth.profile.rating_count === 1 ? '' : 's' }}
          </p>
        </template>
        <p v-else class="text-xs text-azul-medio">Sin reseñas<br />todavía</p>
      </div>
    </div>

    <AppSection title="Mi actividad">
      <AppCard :padding="false" class="overflow-hidden divide-y divide-azul-gris/10">
        <AppMenuRow
          to="/professional/earnings"
          tone="verde"
          title="Mis ganancias"
          subtitle="Saldo, pagos en garantía y retiros"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /></svg>
          </template>
        </AppMenuRow>
        <AppMenuRow
          to="/professional/plans"
          tone="amarillo"
          title="Mi plan"
          :subtitle="auth.isPremium ? 'Premium activo · Ver mi suscripción' : 'Gratuito · Pasate a Premium'"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>
          </template>
        </AppMenuRow>
        <AppMenuRow
          to="/professional/referrals"
          tone="terracota"
          title="Invitá y ganá"
          subtitle="Un trabajo sin comisión por cada invitado que complete un trabajo"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></svg>
          </template>
        </AppMenuRow>
      </AppCard>
    </AppSection>

    <AppSection title="Mi perfil profesional">
      <div class="flex flex-col gap-3">
        <!-- Rubros -->
        <AppCard>
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-semibold text-dark">Mis rubros</h3>
            <button
              v-if="!auth.isPremium && catLimitReached"
              type="button"
              class="inline-flex items-center gap-1.5 text-xs text-azul-medio"
              @click="gateCategories"
            >
              Más rubros con <PremiumBadge />
            </button>
          </div>
          <AppSpinner v-if="loadingCats" size="sm" />
          <div v-else class="flex flex-col gap-3">
            <!-- Los que ofrece: se quitan con la X. Los pausados (se venció el Premium) no se borran -->
            <div v-if="myCategoryList.length" class="flex flex-wrap gap-2">
              <button
                v-for="cat in myCategoryList"
                :key="cat.id"
                type="button"
                :aria-label="pausedCategories.includes(cat.id) ? `${cat.name}, pausado: requiere Premium` : `Quitar ${cat.name}`"
                :class="[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-button text-xs font-medium border transition-all',
                  pausedCategories.includes(cat.id)
                    ? 'bg-white text-azul-medio border-dashed border-terracota/50'
                    : 'bg-terracota text-white border-terracota hover:bg-terracota-dark'
                ]"
                @click="toggleCategory(cat.id)"
              >
                <CategoryIcon :name="cat.name" />
                {{ cat.name }}
                <PremiumBadge v-if="pausedCategories.includes(cat.id)" label="" sr-text="" />
                <AppIcon v-else name="x" :size="13" />
              </button>
            </div>
            <!-- Para sumar otro: elegirlo lo agrega (con el plan gratis, al llegar al límite avisa de Premium) -->
            <CategoryPicker
              v-if="availableCategories.length"
              model-value=""
              :categories="availableCategories"
              :placeholder="myCategoryList.length ? 'Agregar otro rubro' : 'Elegí tu rubro'"
              label="Agregar un rubro"
              @update:model-value="toggleCategory"
            />
          </div>
          <p v-if="!loadingCats && pausedCategories.length" class="text-xs text-azul-medio-dark leading-snug mt-3">
            Los rubros con <PremiumBadge label="" sr-text="rayo" /> quedaron pausados porque se venció tu Premium:
            no aparecés en ellos hasta que vuelvas a Premium.
          </p>
        </AppCard>

        <!-- Acreditaciones (matrícula / certificaciones por rubro; las revisa el
             backoffice y, aprobadas, verifican el perfil) -->
        <AppCard id="acreditaciones" class="scroll-mt-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-semibold text-dark">Acreditaciones</h3>
            <span
              v-if="verificationState === 'verified'"
              class="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-azul-acero/10 text-azul-acero"
            >
              <VerifiedIcon class="w-4 h-4 shrink-0 text-azul-acero" /> Perfil verificado
            </span>
          </div>
          <AppSpinner v-if="loadingCats" size="sm" />
          <template v-else>
            <p v-if="!professionalCertifications.length" class="text-xs text-azul-medio-dark leading-snug">
              Subí tu matrícula o certificado: hasta que lo revisemos y aprobemos, no podés presupuestar y tu perfil no aparece en las búsquedas de los clientes.
            </p>
            <CertificationsCarousel
              v-else
              :certifications="professionalCertifications"
              :categories="visibleCertificationCategories"
              :refetch="refetchCertifications"
              owner
              @replace="openReplaceModal"
            />
            <AppButton variant="secondary" full class="mt-3" @click="handleAddCertificationClick">
              {{ professionalCertifications.length ? 'Agregar otra acreditación' : 'Subir matrícula o certificado' }}
            </AppButton>
          </template>
        </AppCard>

        <!-- Galería de trabajos -->
        <AppCard :padding="false" class="overflow-hidden">
          <div class="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
            <h3 class="text-sm font-semibold text-dark">Mis trabajos realizados</h3>
            <span class="text-xs text-azul-medio">
              {{ portfolioItems.length }} publicado{{ portfolioItems.length === 1 ? '' : 's' }}
            </span>
          </div>

          <AppSpinner v-if="loadingPortfolio" size="sm" class="pb-4" />

          <AppEmptyState
            v-else-if="!portfolioItems.length"
            class="!pt-2"
            icon="images"
            title="Todavía no tenés trabajos en tu galería"
            text="Cuando finalices un trabajo con las fotos del antes y después, va a aparecer acá."
            compact
          />

          <ul v-else class="divide-y divide-azul-gris/10 border-t border-azul-gris/10">
            <li
              v-for="item in portfolioItems"
              :key="item.id"
              :class="['flex items-center gap-3 px-4 py-3 transition-opacity', item.is_visible ? '' : 'opacity-60']"
            >
              <!-- Zona clickeable → detalle -->
              <button
                type="button"
                class="flex items-center gap-3 flex-1 min-w-0 text-left active:scale-[0.98] transition-transform"
                @click="goToDetail(item)"
              >
                <!-- Miniatura -->
                <span class="block w-14 h-14 overflow-hidden shrink-0 bg-crema">
                  <img
                    v-if="portfolioThumb(item)"
                    :src="portfolioThumb(item)!"
                    class="w-full h-full object-cover"
                    :alt="portfolioTitle(item)"
                  />
                  <span v-else class="w-full h-full flex items-center justify-center text-azul-medio/40 text-xl">
                    <AppIcon name="image" :size="22" />
                  </span>
                </span>

                <!-- Info -->
                <span class="block flex-1 min-w-0">
                  <span class="block" :class="['font-semibold text-sm leading-tight truncate', item.is_visible ? 'text-dark' : 'text-azul-medio/60 line-through']">
                    {{ portfolioTitle(item) }}
                  </span>
                  <span class="block text-xs text-azul-medio mt-0.5">
                    {{ item.before_photos.length + item.after_photos.length }}
                    foto{{ item.before_photos.length + item.after_photos.length !== 1 ? 's' : '' }}
                  </span>
                  <span
                    v-if="!item.is_visible"
                    class="inline-block text-[10px] font-semibold text-azul-medio/70 bg-azul-medio/10 px-2 py-0.5 rounded-full mt-0.5"
                  >
                    Oculto
                  </span>
                </span>
              </button>

              <!-- Mostrar / ocultar (Premium) -->
              <button
                type="button"
                :disabled="togglingId === item.id"
                :title="item.is_visible ? 'Ocultar trabajo' : 'Mostrar trabajo'"
                :aria-label="item.is_visible ? 'Ocultar trabajo' : 'Mostrar trabajo'"
                :class="[
                  'relative shrink-0 p-2 rounded-button transition-colors',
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
                <PremiumBadge v-if="!auth.isPremium" label="" class="absolute -top-0.5 -right-0.5" />
              </button>

              <!-- Flecha detalle -->
              <AppIcon name="chevron-right" :size="18" class="text-azul-medio/50 pointer-events-none" />
            </li>
          </ul>
        </AppCard>
      </div>
    </AppSection>

    <AppSection title="Mi cuenta">
      <AppCollapsible
        v-model:open="editOpen"
        title="Mis datos"
        subtitle="Nombre, título, teléfono, dirección y descripción"
      >
        <template #icon>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5" /><path d="M20 21a8 8 0 0 0-16 0" /></svg>
        </template>
        <form novalidate @submit.prevent="save" class="flex flex-col gap-4">
          <AppInput
            :model-value="form.full_name"
            label="Nombre completo"
            :error="errors.full_name"
            :maxlength="LIMITS.fullName"
            autocomplete="name"
            required
            @update:model-value="form.full_name = onlyLetters($event)"
            @blur="touch('full_name')"
          />
          <AppInput
            v-model="form.professional_title"
            label="Título profesional"
            placeholder="Ej.: Electricista matriculado"
            :error="errors.professional_title"
            :maxlength="LIMITS.professionalTitle"
            @blur="touch('professional_title')"
          />
          <AppInput
            :model-value="form.phone"
            label="Teléfono"
            type="tel"
            hint="Con código de área"
            :error="errors.phone"
            :maxlength="20"
            autocomplete="tel"
            @update:model-value="form.phone = onlyPhone($event)"
            @blur="touch('phone')"
          />
          <div class="grid grid-cols-2 gap-3">
            <AppInput
              :model-value="form.city"
              label="Ciudad"
              :error="errors.city"
              :maxlength="LIMITS.place"
              autocomplete="address-level2"
              required
              @update:model-value="form.city = onlyLetters($event)"
              @blur="touch('city')"
            />
            <AppInput
              :model-value="form.province"
              label="Provincia"
              :error="errors.province"
              :maxlength="LIMITS.place"
              autocomplete="address-level1"
              required
              @update:model-value="form.province = onlyLetters($event)"
              @blur="touch('province')"
            />
          </div>
          <AppInput
            v-model="form.address"
            label="Dirección"
            :error="errors.address"
            :maxlength="LIMITS.address"
            autocomplete="street-address"
            required
            @blur="touch('address')"
          />
          <AppTextarea
            v-model="form.description"
            label="Descripción"
            placeholder="Contá tu experiencia..."
            :maxlength="LIMITS.profileDescription"
            :error="errors.description"
            @blur="touch('description')"
          />
          <div class="flex gap-3">
            <AppButton variant="ghost" class="shrink-0" @click="cancelEdit">Cancelar</AppButton>
            <AppButton type="submit" :loading="loading" class="flex-1">Guardar cambios</AppButton>
          </div>
        </form>
      </AppCollapsible>
    </AppSection>

    <AppButton variant="danger-outline" full @click="logout">
      Cerrar sesión
    </AppButton>

    <CreateCertificationModal
    v-model="showCertificationModal"
    :categories="professionalActiveCategories"
    :replacing="replacingCertification"
    :hint="!auth.isPremium && catLimitReached ? 'Con el plan gratuito acreditás tu rubro principal. Con Premium, todos tus rubros.' : undefined"
    @created="refetchCertifications"
    />
  </div>
</template>
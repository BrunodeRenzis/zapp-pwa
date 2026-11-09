<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { TONE_SOFT, TONE_SOLID, type Tone } from '@/shared/utils/tones'
import type { IconName } from '@/shared/utils/icons'
import { approvalsExpired } from '@/modules/profiles/utils/certifications'
import AppIcon from '@/shared/components/AppIcon.vue'

// Aviso de Inicio del profesional: muestra lo más importante que le falta.
// Primero la verificación (sin una acreditación aprobada vigente no aparece en
// las búsquedas de los clientes: rechazada, vencida o sin cargar), después
// completar el perfil (foto, título profesional, descripción) y, si solo está
// esperando la revisión, eso.
// Cada aviso se puede ocultar con la ✕ hasta la próxima sesión.
const auth = useAuthStore()

type NoticeKind = 'rechazado' | 'vencido' | 'verificar' | 'completar' | 'revision'
interface Notice {
  kind: NoticeKind
  icon: IconName
  tone: Tone
  title: string
  text: string
  action?: { label: string; to: string }
}

const ACREDITACIONES = '/professional/profile?seccion=acreditaciones'

function dismissKey(kind: NoticeKind) { return `zapp:aviso-oculto:${kind}` }
function readDismissed(): NoticeKind[] {
  try {
    return (['rechazado', 'vencido', 'verificar', 'completar', 'revision'] as NoticeKind[])
      .filter(k => sessionStorage.getItem(dismissKey(k)) === '1')
  } catch { return [] }
}
const dismissed = ref<NoticeKind[]>(readDismissed())
function dismiss(kind: NoticeKind) {
  dismissed.value = [...dismissed.value, kind]
  try { sessionStorage.setItem(dismissKey(kind), '1') } catch { /* sin almacenamiento: solo se oculta ahora */ }
}

// Estado de las acreditaciones cargadas (las revisa el backoffice)
type CertState = { is_checked: boolean; is_active: boolean; is_expired: boolean; expiration_date: string | null }
const certs = ref<CertState[]>([])
const loaded = ref(false)
onMounted(async () => {
  if (auth.user?.id) {
    const { data } = await supabase
      .from('certifications')
      .select('is_checked, is_active, is_expired, expiration_date')
      .eq('professional_id', auth.user.id)
    certs.value = (data ?? []) as CertState[]
  }
  loaded.value = true
})

const missing = computed(() => {
  const p = auth.profile
  if (!p) return []
  return [
    !p.avatar_url && 'foto',
    !p.professional_title?.trim() && 'título profesional',
    !p.description?.trim() && 'descripción'
  ].filter(Boolean) as string[]
})

// "foto", "foto y descripción", "foto, título profesional y descripción"
const missingText = computed(() => {
  const m = missing.value
  return m.length > 1 ? `${m.slice(0, -1).join(', ')} y ${m[m.length - 1]}` : m[0]
})

// Todos los avisos que aplican, del más importante al menos importante
const notices = computed<Notice[]>(() => {
  const p = auth.profile
  if (!p) return []
  const list: Notice[] = []

  if (p.is_verified !== false && approvalsExpired(certs.value)) {
    list.push({
      kind: 'vencido', icon: 'clock', tone: 'rojo',
      title: 'Tu acreditación venció',
      text: 'Subí la renovada para volver a presupuestar y a aparecer en las búsquedas de los clientes.',
      action: { label: 'Subir la renovada', to: ACREDITACIONES }
    })
  } else if (p.is_verified !== true) {
    const allRejected = certs.value.length > 0 && certs.value.every(c => c.is_checked && !c.is_active)
    if (p.is_verified === false || allRejected) {
      list.push({
        kind: 'rechazado', icon: 'shield', tone: 'rojo',
        title: 'Revisá tus acreditaciones',
        text: 'No pudimos aprobar tu matrícula o certificado. Subí uno vigente para que volvamos a revisar tu perfil.',
        action: { label: 'Ver acreditaciones', to: ACREDITACIONES }
      })
    } else if (!certs.value.length) {
      list.push({
        kind: 'verificar', icon: 'shield', tone: 'azul',
        title: 'Verificá tu perfil',
        text: 'Subí tu matrícula o certificado: hasta que lo aprobemos, no podés presupuestar ni aparecés en las búsquedas de los clientes.',
        action: { label: 'Subir matrícula', to: ACREDITACIONES }
      })
    }
  }

  if (missing.value.length) {
    list.push({
      kind: 'completar', icon: 'user', tone: 'azul',
      title: 'Completá tu perfil',
      text: `Los clientes eligen más a quien conocen. Te falta: ${missingText.value}.`,
      action: { label: 'Completar perfil', to: '/professional/profile?completar=1' }
    })
  }

  if (p.is_verified !== true && !list.some(n => n.kind === 'rechazado' || n.kind === 'vencido' || n.kind === 'verificar')) {
    list.push({
      kind: 'revision', icon: 'clock', tone: 'neutral',
      title: 'Tu perfil está en revisión',
      text: 'Estamos revisando tu acreditación. Cuando la aprobemos, vas a poder presupuestar y aparecer en las búsquedas de los clientes.'
    })
  }

  return list
})

// Se muestra uno solo: el primero que no se haya ocultado
const notice = computed(() =>
  loaded.value ? notices.value.find(n => !dismissed.value.includes(n.kind)) ?? null : null
)

const BORDER: Partial<Record<Tone, string>> = { rojo: 'border-red-500/25', neutral: 'border-azul-medio/20' }
</script>

<template>
  <div
    v-if="notice"
    class="relative flex items-start gap-3 rounded-xl bg-white border shadow-sm px-3.5 py-3 mb-4"
    :class="BORDER[notice.tone] ?? 'border-azul-acero/25'"
  >
    <span class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" :class="TONE_SOFT[notice.tone]">
      <AppIcon :name="notice.icon" :size="18" />
    </span>
    <div class="flex-1 min-w-0 pr-6">
      <p class="text-sm font-bold text-dark">{{ notice.title }}</p>
      <p class="text-xs text-azul-medio-dark leading-snug mt-0.5">{{ notice.text }}</p>
      <RouterLink
        v-if="notice.action"
        :to="notice.action.to"
        class="inline-flex mt-2 rounded-button text-xs font-semibold px-3.5 py-1.5 transition-colors active:scale-95"
        :class="TONE_SOLID[notice.tone]"
      >
        {{ notice.action.label }}
      </RouterLink>
    </div>
    <button
      type="button"
      class="absolute top-2 right-2 w-7 h-7 rounded-button flex items-center justify-center text-azul-medio hover:bg-azul-acero/10"
      aria-label="Ocultar aviso"
      @click="dismiss(notice.kind)"
    >
      <AppIcon name="x" :size="15" />
    </button>
  </div>
</template>

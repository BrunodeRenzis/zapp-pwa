<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { TONE_SOFT, TONE_SOLID, type Tone } from '@/shared/utils/tones'
import type { IconName } from '@/shared/utils/icons'
import { verificationBlock } from '@/modules/profiles/utils/certifications'
import { useMyCertifications } from '@/modules/profiles/composables/useMyCertifications'
import AppIcon from '@/shared/components/AppIcon.vue'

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
  try { sessionStorage.setItem(dismissKey(kind), '1') } catch {  }
}

const { certs, loaded } = useMyCertifications()

const missing = computed(() => {
  const p = auth.profile
  if (!p) return []
  return [
    !p.avatar_url && 'foto',
    !p.professional_title?.trim() && 'título profesional',
    !p.description?.trim() && 'descripción'
  ].filter(Boolean) as string[]
})

const missingText = computed(() => {
  const m = missing.value
  return m.length > 1 ? `${m.slice(0, -1).join(', ')} y ${m[m.length - 1]}` : m[0]
})

const notices = computed<Notice[]>(() => {
  const p = auth.profile
  if (!p) return []
  const list: Notice[] = []

  const block = verificationBlock(p.is_verified, certs.value)
  if (block === 'vencido') {
    list.push({
      kind: 'vencido', icon: 'clock', tone: 'rojo',
      title: 'Tu acreditación venció',
      text: 'Subí la renovada para volver a presupuestar y a aparecer en las búsquedas de los clientes.',
      action: { label: 'Subir la renovada', to: ACREDITACIONES }
    })
  } else if (block === 'rechazado') {
    list.push({
      kind: 'rechazado', icon: 'shield', tone: 'rojo',
      title: 'Revisá tus acreditaciones',
      text: 'No pudimos aprobar tu matrícula o certificado. Subí uno vigente para que volvamos a revisar tu perfil.',
      action: { label: 'Ver acreditaciones', to: ACREDITACIONES }
    })
  } else if (block === 'subir') {
    list.push({
      kind: 'verificar', icon: 'shield', tone: 'azul',
      title: 'Verificá tu perfil',
      text: 'Subí tu matrícula o certificado: hasta que lo aprobemos, no podés presupuestar ni aparecés en las búsquedas de los clientes.',
      action: { label: 'Subir matrícula', to: ACREDITACIONES }
    })
  }

  if (missing.value.length) {
    list.push({
      kind: 'completar', icon: 'user', tone: 'azul',
      title: 'Completá tu perfil',
      text: `Los clientes eligen más a quien conocen. Te falta: ${missingText.value}.`,
      action: { label: 'Completar perfil', to: '/professional/profile?completar=1' }
    })
  }

  if (block === 'revision') {
    list.push({
      kind: 'revision', icon: 'clock', tone: 'neutral',
      title: 'Tu perfil está en proceso de verificación',
      text: 'Ni bien lo aprobemos, se va a desbloquear el envío de presupuestos y vas a aparecer en las búsquedas de los clientes.'
    })
  }

  return list
})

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

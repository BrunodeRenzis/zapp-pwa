<script setup lang="ts">
import { computed } from 'vue'
import type { Certifications } from '@/types/database'
import { TONE_SOFT } from '@/shared/utils/tones'
import {
  certificationType, certificationInstitution, formatCertDate,
  isCertificationExpired, reviewState, REVIEW_LABEL
} from '@/modules/profiles/utils/certifications'
import AppIcon from '@/shared/components/AppIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import CertificationIcon from '@/assets/icons/CertificationIcon.vue'

// Una acreditación (matrícula / certificación) con el estilo del resto de la
// app: tipo y estado arriba, los datos en filas y los enlaces como botones.
// `owner`: la mira el propio profesional (Mi perfil) → ve el estado de la
// revisión, qué hacer si venció y, si se la rechazaron, la opción de volver a
// subirla (emite `replace`).
const props = defineProps<{ certification: Certifications; owner?: boolean }>()
defineEmits<{ replace: [certification: Certifications] }>()

const rejected = computed(() => reviewState(props.certification) === 'rejected')

const expired = computed(() => isCertificationExpired(props.certification))
// En el perfil público solo se muestran las aprobadas: para el cliente, "Verificada"
const status = computed(() => {
  if (expired.value) return { label: 'Vencida', tone: 'rojo' as const }
  if (!props.owner) return { label: 'Verificada', tone: 'verde' as const }
  return REVIEW_LABEL[reviewState(props.certification)]
})
const from = computed(() => formatCertDate(props.certification.issuing_date))
const until = computed(() => formatCertDate(props.certification.expiration_date))
</script>

<template>
  <div
    class="rounded-lg border bg-white p-3.5 flex flex-col gap-3"
    :class="expired ? 'border-red-500/30' : 'border-azul-medio/20'"
  >
    <div class="flex items-center gap-2.5">
      <span
        class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        :class="expired ? 'bg-red-500/10 text-red-600' : 'bg-azul-acero/10 text-azul-acero'"
      >
        <CertificationIcon class="w-[18px] h-[18px]" />
      </span>
      <p class="flex-1 min-w-0 text-sm font-bold text-dark leading-snug">{{ certificationType(certification) }}</p>
      <span class="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full" :class="TONE_SOFT[status.tone]">
        {{ status.label }}
      </span>
    </div>

    <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]" :class="expired ? 'opacity-70' : ''">
      <dt class="text-azul-medio">Organismo</dt>
      <dd class="text-dark font-medium break-words">{{ certificationInstitution(certification) }}</dd>
      <dt class="text-azul-medio">Título</dt>
      <dd class="text-dark font-medium break-words">{{ certification.professional_title }}</dd>
      <template v-if="certification.registration_number">
        <dt class="text-azul-medio">Matrícula N.º</dt>
        <dd class="text-dark font-medium">{{ certification.registration_number }}</dd>
      </template>
      <template v-if="certification.professional_category_number">
        <dt class="text-azul-medio">Categoría</dt>
        <dd class="text-dark font-medium">{{ certification.professional_category_number }}</dd>
      </template>
      <template v-if="from || until">
        <dt class="text-azul-medio">Vigencia</dt>
        <dd class="text-dark font-medium">
          <template v-if="from && until">{{ from }} al {{ until }}</template>
          <template v-else-if="from">Desde {{ from }}</template>
          <template v-else>Hasta {{ until }}</template>
        </dd>
      </template>
    </dl>

    <!-- Rechazada por el backoffice: se puede reemplazar por una corregida -->
    <div v-if="owner && rejected" class="rounded-lg bg-red-500/10 p-3 flex flex-col gap-2.5">
      <p class="text-xs text-red-700 leading-snug">
        El equipo de verificación rechazó esta acreditación. Podés corregirla y volver a enviarla.
      </p>
      <AppButton variant="terracota" size="sm" full @click="$emit('replace', certification)">
        Volver a subir acreditación
      </AppButton>
    </div>

    <p v-if="expired" class="flex items-start gap-1.5 text-xs text-red-700 leading-snug">
      <AppIcon name="clock" :size="14" class="mt-px" />
      <template v-if="owner">Venció{{ until ? ` el ${until}` : '' }}. Subí la acreditación renovada para mantener tu perfil verificado.</template>
      <template v-else>Esta acreditación está vencida.</template>
    </p>

    <div v-if="certification.license_url || certification.verification_link" class="flex gap-2">
      <a
        v-if="certification.license_url"
        :href="certification.license_url"
        target="_blank"
        rel="noopener noreferrer"
        class="flex-1 text-center rounded-button border border-azul-acero text-azul-acero text-xs font-semibold px-3 py-2 hover:bg-azul-acero/5 transition-colors"
      >
        Ver matrícula
      </a>
      <a
        v-if="certification.verification_link"
        :href="certification.verification_link"
        target="_blank"
        rel="noopener noreferrer"
        class="flex-1 inline-flex items-center justify-center gap-1 rounded-button border border-azul-acero text-azul-acero text-xs font-semibold px-3 py-2 hover:bg-azul-acero/5 transition-colors"
      >
        Registro oficial
        <AppIcon name="external-link" :size="12" />
      </a>
    </div>
  </div>
</template>

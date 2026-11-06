<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatDate } from '@/shared/utils/formatters'
import { appOrigin, shareLink } from '@/lib/platform'
import {
  MAX_REWARDED_REFERRALS,
  getMyReferralCode,
  fetchMyReferrals,
  fetchMyBenefits,
  benefitState,
  benefitTitle
} from '@/modules/referrals/services/referrals'
import type { Referral, UserBenefit } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const auth = useAuthStore()
const toast = useToast()

const loading = ref(true)
const code = ref('')
const referrals = ref<Referral[]>([])
const benefits = ref<UserBenefit[]>([])

const shareUrl = computed(() => `${appOrigin() || window.location.origin}/auth/register?ref=${code.value}`)
// Lo que gana quien invita depende de SU rol
const profileRoute = computed(() => auth.isProfessional ? '/professional/profile' : '/client/profile')
const myReward = computed(() => auth.isProfessional ? 'un trabajo sin comisión' : '10% de descuento en un trabajo')
const rewardedCount = computed(() => benefits.value.filter(b => b.reason === 'referral_reward').length)

const STATE_LABEL = { available: 'Disponible', used: 'Usado', expired: 'Vencido' } as const
const STATE_CLASS = {
  available: 'bg-green-600 text-white',
  used: 'bg-azul-medio/10 text-azul-medio',
  expired: 'bg-azul-medio/10 text-azul-medio'
} as const

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

onMounted(async () => {
  if (!auth.user?.id) return
  try {
    const [myCode, myReferrals, myBenefits] = await Promise.all([
      getMyReferralCode(),
      fetchMyReferrals(auth.user.id),
      fetchMyBenefits(auth.user.id)
    ])
    code.value = myCode
    referrals.value = myReferrals
    benefits.value = myBenefits
  } catch {
    toast.error('No pudimos cargar tus invitaciones.')
  } finally {
    loading.value = false
  }
})

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    toast.success('Link copiado')
  } catch {
    toast.error('No pudimos copiar el link.')
  }
}

// En el celular abre el menú nativo (WhatsApp, etc.); si no hay, copia el link
async function share() {
  try {
    const shared = await shareLink({
      title: 'Zapp',
      text: `Sumate a Zapp con mi código ${code.value} y recibí un beneficio en tu primer trabajo.`,
      url: shareUrl.value
    })
    if (!shared) return copyLink()
  } catch {
    // el usuario cerró el menú de compartir: no es un error
  }
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Invitá y ganá" :fallback="profileRoute" />

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else class="flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-6">
      <p class="text-sm text-azul-medio -mb-2">Sumá gente a Zapp y ganá {{ myReward }} por cada uno</p>
      <!-- Código -->
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-5 text-center">
        <p class="text-sm text-azul-medio">Tu código de invitación</p>
        <p class="text-3xl font-bold tracking-widest text-azul-acero mt-1">{{ code }}</p>
        <div class="flex gap-2 mt-4">
          <button class="flex-1 bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3 rounded-button transition-colors active:scale-[0.99]" @click="share">
            Compartir
          </button>
          <button class="flex-1 bg-white border border-azul-medio/25 text-dark font-semibold py-3 rounded-button transition-colors active:scale-[0.99]" @click="copyLink">
            Copiar link
          </button>
        </div>
      </div>

      <!-- Cómo funciona -->
      <section>
        <h2 class="text-base font-bold text-azul-acero px-1 mb-2">Cómo funciona</h2>
        <ol class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 flex flex-col gap-3 text-sm text-dark">
          <li><strong>1.</strong> Compartí tu link o tu código.</li>
          <li>
            <strong>2.</strong> Quien se registre con él recibe <strong>10% de descuento</strong> en un trabajo
            (si es cliente) o <strong>un trabajo sin comisión</strong> (si es profesional).
          </li>
          <li><strong>3.</strong> Cuando complete su primer trabajo, vos recibís <strong>{{ myReward }}</strong>.</li>
        </ol>
        <p class="text-xs text-azul-medio mt-2 leading-relaxed">
          Tope de $&nbsp;10.000 por beneficio. Con profesionales Premium, el descuento del cliente llega hasta la
          comisión del trabajo. Los beneficios vencen a los 90 días y se aplican solos en tu próximo pago.
          Hasta {{ MAX_REWARDED_REFERRALS }} invitados premiados.
        </p>
      </section>

      <!-- Beneficios -->
      <section>
        <h2 class="text-base font-bold text-azul-acero px-1 mb-2">Tus beneficios</h2>
        <AppEmptyState v-if="!benefits.length" class="bg-white rounded-xl shadow-sm border border-azul-gris/10" icon="gift" title="Todavía no tenés beneficios" compact />
        <ul v-else class="flex flex-col gap-2">
          <li v-for="b in benefits" :key="b.id" class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4 py-3 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-dark">{{ capitalize(benefitTitle(b)) }}</p>
              <p class="text-xs text-azul-medio">
                {{ b.reason === 'welcome' ? 'Por registrarte con una invitación' : 'Por invitar a alguien' }}
                <template v-if="benefitState(b) === 'available'"> · vence el {{ formatDate(b.expires_at) }}</template>
              </p>
            </div>
            <span class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0" :class="STATE_CLASS[benefitState(b)]">
              {{ STATE_LABEL[benefitState(b)] }}
            </span>
          </li>
        </ul>
      </section>

      <!-- Invitados -->
      <section>
        <h2 class="text-base font-bold text-azul-acero px-1">Tus invitados</h2>
        <p class="text-xs text-azul-medio mb-2 px-1">{{ rewardedCount }} de {{ MAX_REWARDED_REFERRALS }} premiados</p>
        <AppEmptyState v-if="!referrals.length" class="bg-white rounded-xl shadow-sm border border-azul-gris/10" icon="user" title="Todavía no invitaste a nadie" compact />
        <ul v-else class="flex flex-col gap-2">
          <li v-for="r in referrals" :key="r.id" class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4 py-3 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-dark truncate">{{ r.referred?.full_name ?? 'Usuario' }}</p>
              <p class="text-xs text-azul-medio">Se registró el {{ formatDate(r.created_at) }}</p>
            </div>
            <span
              class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0"
              :class="r.status === 'completed' ? 'bg-green-600 text-white' : 'bg-amarillo/30 text-dark'"
            >
              {{ r.status === 'completed' ? 'Completó su primer trabajo' : 'Registrado' }}
            </span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

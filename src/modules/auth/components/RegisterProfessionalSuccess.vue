<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { IconName } from '@/shared/utils/icons'
import AppCard from '@/shared/components/AppCard.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import BrandDots from '@/shared/components/BrandDots.vue'

// Cierre del registro del profesional: qué pasa con la cuenta recién creada y
// por dónde seguir. El cliente no la ve: entra directo a la app.
const router = useRouter()
const auth = useAuthStore()

const firstName = computed(() => auth.profile?.full_name?.trim().split(/\s+/)[0] ?? '')

// "tu foto" o "tu foto y una descripción" (la descripción es opcional en el registro)
const missing = computed(() =>
  [!auth.profile?.avatar_url && 'tu foto', !auth.profile?.description?.trim() && 'una descripción']
    .filter(Boolean)
    .join(' y ')
)

const steps = computed<{ icon: IconName; title: string; text: string }[]>(() => [
  {
    icon: 'clock',
    title: 'Revisamos tu acreditación',
    text: 'Cuando la aprobemos, vas a poder mandar presupuestos y aparecer en las búsquedas de los clientes.'
  },
  ...(missing.value
    ? [{ icon: 'user' as const, title: 'Completá tu perfil', text: `Sumá ${missing.value}: los clientes eligen más a quien conocen.` }]
    : []),
  {
    icon: 'search',
    title: 'Mirá los trabajos de tu zona',
    text: 'Ya podés ver los pedidos de tu rubro cerca tuyo, para presupuestarlos apenas te verifiquemos.'
  }
])
</script>

<template>
  <div class="relative isolate flex flex-col items-center text-center pt-2">
    <!-- Los márgenes compensan el padding del AuthLayout para llegar al borde de la pantalla -->
    <BrandDots class="-mx-5 -mt-7" />

    <!-- Check -->
    <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-6 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
      <svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    </div>

    <h1 class="text-2xl font-bold text-dark mb-2">¡Tu cuenta está creada!</h1>
    <p class="text-sm text-azul-medio leading-relaxed max-w-xs mb-6">
      Te damos la bienvenida a Zapp<template v-if="firstName">, {{ firstName }}</template>. Esto es lo que sigue:
    </p>

    <AppCard class="w-full text-left mb-7">
      <ol class="flex flex-col gap-4">
        <li v-for="step in steps" :key="step.title" class="flex items-start gap-3">
          <span class="w-9 h-9 rounded-lg bg-azul-acero/10 text-azul-acero flex items-center justify-center shrink-0">
            <AppIcon :name="step.icon" :size="18" />
          </span>
          <div>
            <p class="text-sm font-bold text-dark">{{ step.title }}</p>
            <p class="text-xs text-azul-medio-dark leading-snug mt-0.5">{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </AppCard>

    <div class="w-full flex flex-col gap-3">
      <button
        type="button"
        class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
        @click="router.replace(auth.dashboardRoute)"
      >
        Ir al inicio
      </button>
      <button
        type="button"
        class="w-full bg-white border border-azul-acero text-azul-acero font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] hover:bg-azul-acero/5"
        @click="router.replace('/professional/profile?completar=1')"
      >
        Completar mi perfil
      </button>
    </div>
  </div>
</template>

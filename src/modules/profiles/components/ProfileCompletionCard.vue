<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import AppIcon from '@/shared/components/AppIcon.vue'

// Aviso "Completá tu perfil" (Inicio del profesional): dice exactamente qué
// falta (foto, título profesional, descripción) y lleva a completarlo. Se
// puede ocultar con la ✕ hasta la próxima sesión.
const auth = useAuthStore()

const DISMISS_KEY = 'zapp:perfil-aviso-oculto'
function readDismissed(): boolean {
  try { return sessionStorage.getItem(DISMISS_KEY) === '1' } catch { return false }
}
const dismissed = ref(readDismissed())
function dismiss() {
  dismissed.value = true
  try { sessionStorage.setItem(DISMISS_KEY, '1') } catch { /* sin almacenamiento: solo se oculta ahora */ }
}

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
</script>

<template>
  <div v-if="missing.length && !dismissed" class="relative flex items-start gap-3 rounded-xl bg-white border border-azul-acero/25 shadow-sm px-3.5 py-3 mb-4">
    <span class="w-9 h-9 rounded-lg bg-azul-acero/10 text-azul-acero flex items-center justify-center shrink-0">
      <AppIcon name="user" :size="18" />
    </span>
    <div class="flex-1 min-w-0 pr-6">
      <p class="text-sm font-bold text-dark">Completá tu perfil</p>
      <p class="text-xs text-azul-medio-dark leading-snug mt-0.5">
        Los clientes eligen más a quien conocen. Te falta: {{ missingText }}.
      </p>
      <RouterLink
        to="/professional/profile?completar=1"
        class="inline-flex mt-2 rounded-button bg-azul-acero hover:bg-azul-acero-dark text-white text-xs font-semibold px-3.5 py-1.5 transition-colors active:scale-95"
      >
        Completar perfil
      </RouterLink>
    </div>
    <button
      type="button"
      class="absolute top-2 right-2 w-7 h-7 rounded-button flex items-center justify-center text-azul-medio hover:bg-azul-acero/10"
      aria-label="Ocultar aviso"
      @click="dismiss"
    >
      <AppIcon name="x" :size="15" />
    </button>
  </div>
</template>

<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { useId } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppButton from './AppButton.vue'

const { visible, message, close } = usePremiumGate()
const router = useRouter()
const auth = useAuthStore()
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()

function goToPlans() {
  close()
  const base = auth.isProfessional ? '/professional' : '/client'
  router.push(`${base}/plans`)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="close">
        <Transition name="slide-up">
          <div role="dialog" aria-modal="true" :aria-labelledby="titleId" v-if="visible" class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-10">
            <!-- Handle -->
            <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-5" />

            <!-- Icon + title -->
            <div class="flex flex-col items-center text-center mb-4">
              <div class="w-14 h-14 rounded-full bg-amarillo/15 flex items-center justify-center mb-3 text-amber-700">
                <AppIcon name="lock" :size="28" />
              </div>
              <h2 :id="titleId" class="text-lg font-bold text-dark">Función Premium</h2>
            </div>

            <!-- Message -->
            <p class="text-sm text-azul-medio text-center leading-relaxed mb-2">
              {{ message }}
            </p>
            <p class="text-sm text-center mb-6">
              <button
                type="button"
                class="inline-flex items-center gap-1 text-azul-acero font-semibold underline underline-offset-2"
                @click="goToPlans"
              >
                Ver todos los planes
                <AppIcon name="arrow-right" :size="14" />
              </button>
            </p>

            <!-- CTA -->
            <AppButton full size="lg" @click="goToPlans">
              <AppIcon name="bolt" :size="18" />
              Conocer Premium
            </AppButton>

            <button
              type="button"
              class="w-full text-center text-sm text-azul-medio mt-3 py-2"
              @click="close"
            >
              Ahora no
            </button>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.slide-up-enter-active, .slide-up-leave-active { transition: transform 0.25s ease-out; }
.slide-up-enter-from, .slide-up-leave-to { transform: translateY(100%); }
</style>

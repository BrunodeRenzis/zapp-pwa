<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppButton from './AppButton.vue'

const { visible, message, close } = usePremiumGate()
const router = useRouter()
const auth = useAuthStore()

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
          <div v-if="visible" class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-10">
            <!-- Handle -->
            <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-5" />

            <!-- Icon + title -->
            <div class="flex flex-col items-center text-center mb-4">
              <div class="w-14 h-14 rounded-full bg-amarillo/15 flex items-center justify-center text-3xl mb-3">
                🔒
              </div>
              <h2 class="text-lg font-bold text-dark">Función Premium</h2>
            </div>

            <!-- Message -->
            <p class="text-sm text-azul-medio text-center leading-relaxed mb-2">
              {{ message }}
            </p>
            <p class="text-sm text-center mb-6">
              <button
                type="button"
                class="text-azul-acero font-semibold underline underline-offset-2"
                @click="goToPlans"
              >
                Ver todos los planes →
              </button>
            </p>

            <!-- CTA -->
            <AppButton full size="lg" @click="goToPlans">
              ⚡ Conocer Premium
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

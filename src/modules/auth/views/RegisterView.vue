<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { UserRole } from '@/types/database'
import type { RegisterWizardState } from '@/modules/auth/types'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useToast } from '@/shared/composables/useToast'
import RegisterRoleSelector from '@/modules/auth/components/RegisterRoleSelector.vue'
import RegisterBaseFormStep from '@/modules/auth/components/RegisterBaseForm.vue'
import RegisterLocationFormStep from '@/modules/auth/components/RegisterLocationForm.vue'
import RegisterProfessionalFormStep from '@/modules/auth/components/RegisterProfessionalForm.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const { registerClient, registerProfessional } = useAuth()
const toast = useToast()

const loading = ref(false)

const wizard = ref<RegisterWizardState>({
  step: 0,
  base: { role: 'client', full_name: '', email: '', password: '', password_confirm: '', dni: '', phone: '' },
  location: { city: '', province: '', address: '', latitude: null, longitude: null },
  professional: { professional_title: '', category_ids: [], description: '' }
})

const totalSteps = ref(3)

function setRole(role: UserRole) {
  wizard.value.base.role = role
  totalSteps.value = role === 'professional' ? 4 : 3
}

function canProceed(): boolean {
  const { step, base } = wizard.value
  if (step === 0) return !!base.role
  if (step === 1) {
    return !!(base.full_name && base.dni && base.email && base.password &&
      base.password === base.password_confirm && base.password.length >= 8)
  }
  if (step === 2) return !!(wizard.value.location.city && wizard.value.location.province)
  if (step === 3) {
    const p = wizard.value.professional
    return !!(p.professional_title && p.category_ids.length > 0)
  }
  return true
}

function prev() {
  if (wizard.value.step > 0) wizard.value.step--
}

async function next() {
  const { step, base } = wizard.value
  const isLastStep = step === totalSteps.value - 1

  if (!isLastStep) {
    wizard.value.step++
    return
  }

  // Submit
  loading.value = true
  try {
    if (base.role === 'client') {
      await registerClient(base, wizard.value.location)
    } else {
      await registerProfessional(base, wizard.value.location, wizard.value.professional)
    }
    toast.success('¡Cuenta creada! Revisá tu email para confirmar.')
    router.push('/auth/login')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al registrarse')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="py-4">
    <!-- Progress dots -->
    <div class="flex items-center gap-2 mb-8">
      <button
        v-for="i in totalSteps"
        :key="i"
        :class="[
          'h-2 rounded-full transition-all',
          wizard.step >= i - 1 ? 'bg-amarillo' : 'bg-azul-gris/20',
          wizard.step === i - 1 ? 'w-6' : 'w-2'
        ]"
      />
    </div>

    <form @submit.prevent="next" class="flex flex-col gap-6">
      <!-- Step 0: Role selector -->
      <RegisterRoleSelector
        v-if="wizard.step === 0"
        :model-value="wizard.base.role"
        @update:model-value="setRole"
      />

      <!-- Step 1: Basic info -->
      <RegisterBaseFormStep
        v-else-if="wizard.step === 1"
        v-model="wizard.base"
      />

      <!-- Step 2: Location -->
      <RegisterLocationFormStep
        v-else-if="wizard.step === 2"
        v-model="wizard.location"
      />

      <!-- Step 3: Professional-only -->
      <RegisterProfessionalFormStep
        v-else-if="wizard.step === 3"
        v-model="wizard.professional"
      />

      <!-- Nav buttons -->
      <div class="flex gap-3 pt-2">
        <AppButton v-if="wizard.step > 0" variant="ghost" type="button" @click="prev">
          ← Atrás
        </AppButton>
        <AppButton
          type="submit"
          :loading="loading"
          :disabled="!canProceed()"
          full
          size="lg"
        >
          {{ wizard.step === totalSteps - 1 ? 'Crear cuenta' : 'Continuar →' }}
        </AppButton>
      </div>
    </form>

    <p class="text-center text-sm text-azul-gris mt-6">
      ¿Ya tenés cuenta?
      <RouterLink to="/auth/login" class="text-azul-acero font-semibold hover:underline ml-1">
        Ingresá
      </RouterLink>
    </p>
  </div>
</template>

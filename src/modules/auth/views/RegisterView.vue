<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { UserRole } from '@/types/database'
import type { RegisterWizardState } from '@/modules/auth/types'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import RegisterRoleSelector from '@/modules/auth/components/RegisterRoleSelector.vue'
import RegisterBaseFormStep from '@/modules/auth/components/RegisterBaseForm.vue'
import RegisterLocationFormStep from '@/modules/auth/components/RegisterLocationForm.vue'
import RegisterProfessionalFormStep from '@/modules/auth/components/RegisterProfessionalForm.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const auth = useAuthStore()
const { registerClient, registerProfessional } = useAuth()
const toast = useToast()

const loading = ref(false)

// Validación de email duplicado
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const emailTaken = ref(false)
const emailChecking = ref(false)
const emailError = ref('')

async function checkEmail(): Promise<boolean> {
  const email = wizard.value.base.email.trim()
  emailError.value = ''
  emailTaken.value = false
  if (!EMAIL_RE.test(email)) return true // el formato lo valida el required/canProceed
  emailChecking.value = true
  try {
    const { data, error } = await supabase.rpc('email_exists', { p_email: email })
    if (error) return true // fail-open: el signUp final igual detecta duplicados
    emailTaken.value = data === true
    if (emailTaken.value) emailError.value = 'Este email ya está registrado. Iniciá sesión.'
    return !emailTaken.value
  } catch {
    return true // fail-open: el signUp final igual detecta duplicados
  } finally {
    emailChecking.value = false
  }
}

const wizard = ref<RegisterWizardState>({
  step: 0,
  base: { role: 'client', full_name: '', email: '', password: '', password_confirm: '', dni: '', phone: '' },
  location: { city: '', province: '', address: '', latitude: null, longitude: null },
  professional: {
    category_ids: [],
    accreditation_type: '',
    accreditation_type_other: '',
    issuing_institution: '',
    issuing_institution_other: '',
    professional_title: '', 
    registration_number: '',
    professional_category_number: '',
    issuing_date: '',
    expiration_date: '',
    verification_link: '',
    license_file: null ,
    description: '', 
    }
})

const totalSteps = ref(3)

// Si el usuario corrige el email, limpiar el estado de "ya registrado"
watch(() => wizard.value.base.email, () => {
  emailTaken.value = false
  emailError.value = ''
})

function setRole(role: UserRole) {
  wizard.value.base.role = role
  totalSteps.value = role === 'professional' ? 4 : 3
}

function canProceed(): boolean {
  const { step, base } = wizard.value
  if (step === 0) return !!base.role
  if (step === 1) {
    return !!(base.full_name && !/\d/.test(base.full_name) &&
      base.dni && EMAIL_RE.test(base.email.trim()) &&
      !/[a-zA-Z]/.test(base.phone) && base.password &&
      base.password === base.password_confirm && base.password.length >= 8 &&
      !emailTaken.value && !emailChecking.value)
  }
  if (step === 2) {
    const l = wizard.value.location
    return !!(l.city && !/\d/.test(l.city) && l.province && !/\d/.test(l.province) && l.address)
  }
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
    // Antes de salir del paso de datos, chequear que el email no exista
    if (step === 1) {
      const ok = await checkEmail()
      if (!ok) return
    }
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
    // Entrar directo a la app según el rol
    router.replace(auth.dashboardRoute)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al registrarse')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="pt-1">
    <!-- Stepper de línea conectada -->
    <div class="flex items-center mb-7 px-1">
      <template v-for="i in totalSteps" :key="i">
        <span
          class="w-3 h-3 rounded-full shrink-0 transition-colors"
          :class="wizard.step >= i - 1 ? 'bg-azul-acero' : 'bg-[#B1B7BF]'"
        />
        <span
          v-if="i < totalSteps"
          class="flex-1 h-0.5 transition-colors"
          :class="wizard.step >= i ? 'bg-azul-acero' : 'bg-[#B1B7BF]'"
        />
      </template>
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
        :email-error="emailError"
        @email-blur="checkEmail"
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
      <div class="flex gap-3">
        <AppButton v-if="wizard.step > 0" variant="terracota" type="button" @click="prev">
          ‹ Atrás
        </AppButton>
        <AppButton
          type="submit"
          variant="secondary"
          :loading="loading"
          :disabled="!canProceed()"
          full
          size="lg"
        >
          {{ wizard.step === totalSteps - 1 ? 'Crear cuenta ✓' : 'Continuar ›' }}
        </AppButton>
      </div>
    </form>

    <p class="text-center text-sm text-azul-medio mt-5">
      ¿Ya tenés cuenta?
      <RouterLink to="/auth/login" class="text-terracota font-semibold hover:underline ml-1">
        Iniciá sesión
      </RouterLink>
    </p>
  </div>
</template>

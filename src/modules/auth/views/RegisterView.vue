<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { UserRole } from '@/types/database'
import type { RegisterWizardState } from '@/modules/auth/types'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { EMAIL_RE, dniError as dniFormatError } from '@/shared/utils/validation'
import { safeRedirect } from '@/shared/utils/navigation'
import {
  checkReferralCode,
  applyReferralCode,
  benefitTitle,
  savePendingReferralCode,
  getPendingReferralCode,
  clearPendingReferralCode
} from '@/modules/referrals/services/referrals'
import RegisterRoleSelector from '@/modules/auth/components/RegisterRoleSelector.vue'
import RegisterBaseFormStep from '@/modules/auth/components/RegisterBaseForm.vue'
import RegisterLocationFormStep from '@/modules/auth/components/RegisterLocationForm.vue'
import RegisterProfessionalFormStep from '@/modules/auth/components/RegisterProfessionalForm.vue'
import RegisterProfessionalSuccess from '@/modules/auth/components/RegisterProfessionalSuccess.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const { registerClient, registerProfessional } = useAuth()
const toast = useToast()

const loading = ref(false)
// Cuenta de profesional ya creada: se muestra qué sigue en vez del formulario
const created = ref(false)
// Formularios de cada paso: al tocar "Continuar" marcan lo que falta o está mal
const baseForm = ref<InstanceType<typeof RegisterBaseFormStep> | null>(null)
const locationForm = ref<InstanceType<typeof RegisterLocationFormStep> | null>(null)
// Formulario del paso profesional: valida la acreditación antes de crear la cuenta
const proForm = ref<InstanceType<typeof RegisterProfessionalFormStep> | null>(null)

// ── Código de invitación (referidos) ─────────────────────────────────────────
// Llega por link (?ref=CODIGO) o se escribe en el primer paso. Se guarda hasta
// terminar el registro y se aplica recién cuando la cuenta ya existe.
const referralCode = ref('')
const referrerName = ref<string | null>(null)
const showCodeInput = ref(false)
const codeInput = ref('')
const codeError = ref('')
const checkingCode = ref(false)

async function validateReferralCode(code: string): Promise<boolean> {
  const clean = code.trim().toUpperCase()
  if (!clean) return false
  checkingCode.value = true
  codeError.value = ''
  try {
    const name = await checkReferralCode(clean)
    if (!name) {
      codeError.value = 'Ese código de invitación no existe.'
      return false
    }
    referralCode.value = clean
    referrerName.value = name
    savePendingReferralCode(clean)
    return true
  } catch {
    codeError.value = 'No pudimos validar el código. Probá de nuevo.'
    return false
  } finally {
    checkingCode.value = false
  }
}

function removeReferralCode() {
  referralCode.value = ''
  referrerName.value = null
  codeInput.value = ''
  clearPendingReferralCode()
}

onMounted(async () => {
  const fromLink = typeof route.query.ref === 'string' ? route.query.ref : ''
  const code = fromLink || getPendingReferralCode() || ''
  if (!code) return
  if (!(await validateReferralCode(code))) {
    // Código inválido: lo dejamos a la vista para que lo corrija o lo quite
    clearPendingReferralCode()
    codeInput.value = code
    showCodeInput.value = true
  }
})

// Se llama con la cuenta ya creada. Si falla, el registro igual queda hecho.
async function applyPendingReferral() {
  if (!referralCode.value) return
  try {
    const benefit = await applyReferralCode(referralCode.value)
    toast.success(`¡Ganaste ${benefitTitle(benefit)} por registrarte con una invitación!`)
  } catch (err: unknown) {
    toast.warning(`Tu cuenta se creó, pero no pudimos aplicar el código: ${err instanceof Error ? err.message : 'error inesperado'}`)
  } finally {
    clearPendingReferralCode()
  }
}

// Validación de email duplicado
const emailTaken = ref(false)
const emailChecking = ref(false)
const emailError = ref('')

async function checkEmail(): Promise<boolean> {
  const email = wizard.value.base.email.trim()
  emailError.value = ''
  emailTaken.value = false
  if (!EMAIL_RE.test(email)) return true // el formato lo marca el formulario (RegisterBaseForm)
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

// DNI repetido: un DNI por cuenta (dni_exists y el trigger de supabase/sql/21_dni_unico.sql)
const dniTaken = ref(false)
const dniChecking = ref(false)
const dniError = ref('')

async function checkDni(): Promise<boolean> {
  const dni = wizard.value.base.dni.trim()
  dniError.value = ''
  dniTaken.value = false
  if (dniFormatError(dni)) return true // el formato lo marca el formulario (RegisterBaseForm)
  dniChecking.value = true
  try {
    const { data, error } = await supabase.rpc('dni_exists', { p_dni: dni })
    if (error) return true // fail-open: la base igual lo frena al crear la cuenta
    dniTaken.value = data === true
    if (dniTaken.value) dniError.value = 'Ya existe una cuenta con ese DNI. Si es tuya, iniciá sesión.'
    return !dniTaken.value
  } catch {
    return true
  } finally {
    dniChecking.value = false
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

// Si el usuario corrige el email o el DNI, limpiar el estado de "ya registrado"
watch(() => wizard.value.base.email, () => {
  emailTaken.value = false
  emailError.value = ''
})
watch(() => wizard.value.base.dni, () => {
  dniTaken.value = false
  dniError.value = ''
})

function setRole(role: UserRole) {
  wizard.value.base.role = role
  totalSteps.value = role === 'professional' ? 4 : 3
}

// Desde la landing llega con el tipo de cuenta ya elegido (?role=client o ?role=professional):
// queda marcado en el primer paso, donde igual se puede cambiar
watch(() => route.query.role, role => {
  if (role === 'client' || role === 'professional') setRole(role)
}, { immediate: true })

// El botón queda habilitado y, al tocarlo, cada paso marca lo que falta o está
// mal (ver next()): así se sabe por qué no avanza
function canProceed(): boolean {
  const { step, base } = wizard.value
  if (step === 0) return !!base.role
  if (step === 1) return !emailChecking.value && !dniChecking.value
  return true
}

function prev() {
  if (wizard.value.step > 0) wizard.value.step--
}

async function next() {
  const { step, base } = wizard.value
  const isLastStep = step === totalSteps.value - 1

  if (step === 1 && !(await baseForm.value?.validate())) return
  if (step === 2 && !(await locationForm.value?.validate())) return

  if (!isLastStep) {
    // Antes de salir del paso de datos, chequear que el email y el DNI no estén en otra cuenta
    if (step === 1) {
      const [emailOk, dniOk] = await Promise.all([checkEmail(), checkDni()])
      if (!emailOk || !dniOk) return
    }
    wizard.value.step++
    return
  }

  // Submit
  if (base.role === 'professional' && !(await proForm.value?.validate())) return
  // Último control antes de crear la cuenta: si el DNI ya se usó mientras completaba los pasos,
  // vuelve al paso de datos (si no, la cuenta de acceso se crearía sin perfil)
  if (!(await checkDni())) {
    wizard.value.step = 1
    return
  }
  loading.value = true
  try {
    // Sin espacios de más al principio, al final ni repetidos
    const tidy = (v: string) => v.trim().replace(/\s+/g, ' ')
    const cleanBase = { ...base, full_name: tidy(base.full_name), email: base.email.trim(), dni: base.dni.trim(), phone: tidy(base.phone) }
    const l = wizard.value.location
    const cleanLocation = { ...l, city: tidy(l.city), province: tidy(l.province), address: tidy(l.address) }
    if (base.role === 'client') {
      await registerClient(cleanBase, cleanLocation)
    } else {
      await registerProfessional(cleanBase, cleanLocation, wizard.value.professional)
    }
    await applyPendingReferral()
    // El profesional ve primero qué sigue (revisión de su acreditación, completar
    // el perfil); el cliente entra directo a la app
    if (base.role === 'professional') created.value = true
    // "Publicar un trabajo" de la landing llega con ?redirect=/client/jobs/create
    else router.replace(safeRedirect(route.query.redirect) ?? auth.dashboardRoute)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al registrarse')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <RegisterProfessionalSuccess v-if="created" />

  <div v-else class="pt-1">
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

    <form novalidate class="flex flex-col gap-6" @submit.prevent="next">
      <!-- Step 0: Role selector -->
      <RegisterRoleSelector
        v-if="wizard.step === 0"
        :model-value="wizard.base.role"
        @update:model-value="setRole"
      />

      <!-- Step 1: Basic info -->
      <RegisterBaseFormStep
        v-else-if="wizard.step === 1"
        ref="baseForm"
        v-model="wizard.base"
        :email-error="emailError"
        :dni-error="dniError"
        @email-blur="checkEmail"
        @dni-blur="checkDni"
      />

      <!-- Step 2: Location -->
      <RegisterLocationFormStep
        v-else-if="wizard.step === 2"
        ref="locationForm"
        v-model="wizard.location"
        :role="wizard.base.role"
      />

      <!-- Step 3: Professional-only -->
      <RegisterProfessionalFormStep
        v-else-if="wizard.step === 3"
        ref="proForm"
        v-model="wizard.professional"
      />

      <!-- Código de invitación (solo en el primer paso) -->
      <div v-if="wizard.step === 0">
        <div v-if="referrerName" class="rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm text-dark">
          <AppIcon name="gift" :size="16" class="inline-block align-[-3px] mr-1 text-green-700" />Te invitó <strong>{{ referrerName }}</strong> (código {{ referralCode }}).
          Al crear tu cuenta recibís tu beneficio de bienvenida.
          <button type="button" class="block mt-1 text-xs text-azul-medio underline" @click="removeReferralCode">
            Quitar código
          </button>
        </div>
        <template v-else>
          <button
            v-if="!showCodeInput"
            type="button"
            class="text-sm font-semibold text-azul-acero hover:underline"
            @click="showCodeInput = true"
          >
            ¿Tenés un código de invitación?
          </button>
          <div v-else class="flex gap-2">
            <input
              v-model="codeInput"
              type="text"
              autocomplete="off"
              placeholder="Ej.: AXEL4F2"
              aria-label="Código de invitación"
              class="flex-1 min-w-0 rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark uppercase placeholder:normal-case placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero hover:border-azul-gris/40"
              @keydown.enter.prevent="validateReferralCode(codeInput)"
            >
            <AppButton
              type="button"
              variant="secondary"
              :loading="checkingCode"
              :disabled="!codeInput.trim()"
              @click="validateReferralCode(codeInput)"
            >
              Aplicar
            </AppButton>
          </div>
          <p v-if="codeError" class="text-xs text-red-500 mt-1.5">{{ codeError }}</p>
        </template>
      </div>

      <!-- Nav buttons -->
      <div class="flex gap-3">
        <AppButton v-if="wizard.step > 0" variant="terracota" type="button" class="shrink-0 whitespace-nowrap" @click="prev">
          <AppIcon name="arrow-left" :size="16" />
          Volver
        </AppButton>
        <AppButton
          type="submit"
          variant="secondary"
          :loading="loading"
          :disabled="!canProceed()"
          full
          size="lg"
        >
          <template v-if="wizard.step === totalSteps - 1">Crear cuenta <AppIcon name="check" :size="18" class="stroke-[2.5]" /></template>
          <template v-else>Continuar <AppIcon name="arrow-right" :size="18" /></template>
        </AppButton>
      </div>
    </form>

    <p class="text-center text-sm text-azul-medio mt-5">
      ¿Ya tenés cuenta?
      <RouterLink :to="{ name: 'login', query: route.query }" class="text-terracota font-semibold hover:underline ml-1">
        Iniciá sesión
      </RouterLink>
    </p>
  </div>
</template>

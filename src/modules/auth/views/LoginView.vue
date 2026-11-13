<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppInput from '@/shared/components/AppInput.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, emailError } from '@/shared/utils/validation'

const { login, requestPasswordReset } = useAuth()
const auth = useAuthStore()
const toast = useToast()
// Para pasarle al registro los datos con los que llegó (a dónde iba, tipo de cuenta, invitación)
const route = useRoute()

onMounted(() => {
  if (auth.blockedMessage) {
    toast.error(auth.blockedMessage)
    auth.blockedMessage = null
  }
})

const email = ref('')
const password = ref('')
const showResetForm = ref(false)
const resetEmail = ref('')
const resetLoading = ref(false)
// Link enviado: se queda en la pantalla con el aviso (si cambia el email, se oculta)
const resetSent = ref(false)
watch(resetEmail, () => { resetSent.value = false })

// Al tocar "Ingresar" se marca lo que falta; el formato de la contraseña no se revisa acá
// (las cuentas viejas pueden tener otra regla)
const loginForm = useFormErrors({
  email: () => emailError(email.value),
  password: () => (password.value ? undefined : 'Ingresá tu contraseña.')
})
const resetForm = useFormErrors({
  email: () => emailError(resetEmail.value)
})

function closeResetForm() {
  showResetForm.value = false
  resetEmail.value = ''
  resetSent.value = false
  resetForm.reset()
}

async function submit() {
  if (!(await loginForm.validate())) return
  await login(email.value.trim(), password.value)
}

async function handlePasswordReset() {
  if (!(await resetForm.validate())) return
  resetLoading.value = true
  try {
    await requestPasswordReset(resetEmail.value.trim())
    resetSent.value = true
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar email')
  } finally {
    resetLoading.value = false
  }
}
</script>

<template>
  <div class="pt-2">
    <template v-if="!showResetForm">
      <h1 class="text-2xl font-bold text-dark text-center mb-1">¡Bienvenido!</h1>
      <p class="text-sm text-azul-medio text-center mb-8">Ingresá a tu cuenta para continuar</p>

      <form novalidate @submit.prevent="submit" class="flex flex-col gap-4">
        <AppInput
          v-model="email"
          label="Email"
          type="email"
          placeholder="tu@email.com"
          :error="loginForm.errors.value.email"
          :maxlength="LIMITS.email"
          autocomplete="email"
          required
          @blur="loginForm.touch('email')"
        />
        <AppInput
          v-model="password"
          label="Contraseña"
          type="password"
          placeholder="••••••••"
          :error="loginForm.errors.value.password"
          autocomplete="current-password"
          required
        />

        <button
          type="submit"
          :disabled="auth.loading"
          class="mt-2 w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        >
          <svg v-if="auth.loading" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Ingresar
        </button>
      </form>

      <div class="mt-5 text-sm text-azul-medio text-center space-y-1.5">
        <p>
          ¿Todavía no tenés cuenta?
          <RouterLink :to="{ name: 'register', query: route.query }" class="text-terracota font-semibold hover:underline">Registrate</RouterLink>.
        </p>
        <p>
          ¿Olvidaste la contraseña?
          <button type="button" class="text-terracota font-semibold hover:underline" @click="showResetForm = true">Hacé clic acá</button>.
        </p>
      </div>
    </template>

    <template v-else>
      <h1 class="text-2xl font-bold text-dark text-center mb-1">Recuperar contraseña</h1>
      <p class="text-sm text-azul-medio text-center mb-8">Ingresá tu email para recibir un link de recuperación</p>

      <form novalidate @submit.prevent="handlePasswordReset" class="flex flex-col gap-4">
        <AppInput
          v-model="resetEmail"
          label="Email"
          type="email"
          placeholder="tu@email.com"
          :error="resetForm.errors.value.email"
          :maxlength="LIMITS.email"
          autocomplete="email"
          required
          @blur="resetForm.touch('email')"
        />

        <button
          type="submit"
          :disabled="resetLoading"
          class="mt-2 w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        >
          <svg v-if="resetLoading" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Enviar link de recuperación
        </button>
      </form>

      <div v-if="resetSent" role="status" class="mt-5 flex items-start gap-2.5 rounded-2xl bg-green-600/10 px-3.5 py-3 text-green-700">
        <AppIcon name="mail" :size="18" class="mt-px" />
        <p class="text-[13px] leading-snug">
          Te enviamos un email con el link para crear una nueva contraseña. Revisá también la carpeta de spam.
        </p>
      </div>

      <button
        type="button"
        class="text-sm text-terracota font-semibold hover:underline mt-5 flex items-center gap-1 mx-auto"
        @click="closeResetForm"
      >
        <AppIcon name="arrow-left" :size="16" />
        Volver a iniciar sesión
      </button>
    </template>
  </div>
</template>

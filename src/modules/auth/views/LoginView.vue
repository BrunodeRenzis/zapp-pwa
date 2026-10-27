<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, watch, onMounted } from 'vue'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppInput from '@/shared/components/AppInput.vue'

const { login, requestPasswordReset } = useAuth()
const auth = useAuthStore()
const toast = useToast()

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

function closeResetForm() {
  showResetForm.value = false
  resetEmail.value = ''
  resetSent.value = false
}

async function submit() {
  if (!email.value || !password.value) return
  await login(email.value, password.value)
}

async function handlePasswordReset() {
  if (!resetEmail.value) return
  resetLoading.value = true
  try {
    await requestPasswordReset(resetEmail.value)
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

      <form @submit.prevent="submit" class="flex flex-col gap-4">
        <AppInput v-model="email" label="Email" type="email" placeholder="tu@email.com" required />
        <AppInput v-model="password" label="Contraseña" type="password" placeholder="••••••••" required />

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
          <RouterLink to="/auth/register" class="text-terracota font-semibold hover:underline">Registrate</RouterLink>.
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

      <form @submit.prevent="handlePasswordReset" class="flex flex-col gap-4">
        <AppInput v-model="resetEmail" label="Email" type="email" placeholder="tu@email.com" required />

        <button
          type="submit"
          :disabled="resetLoading || !resetEmail"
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

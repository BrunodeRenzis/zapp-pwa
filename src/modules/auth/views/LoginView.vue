<script setup lang="ts">
import { ref } from 'vue'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'

const { login, requestPasswordReset } = useAuth()
const auth = useAuthStore()
const toast = useToast()

const email = ref('')
const password = ref('')
const showResetForm = ref(false)
const resetEmail = ref('')
const resetLoading = ref(false)

async function submit() {
  if (!email.value || !password.value) return
  await login(email.value, password.value)
}

async function handlePasswordReset() {
  if (!resetEmail.value) return
  resetLoading.value = true
  try {
    await requestPasswordReset(resetEmail.value)
    toast.success('Email de recuperación enviado. Revisá tu bandeja de entrada.')
    showResetForm.value = false
    resetEmail.value = ''
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al enviar email'
    toast.error(msg)
  } finally {
    resetLoading.value = false
  }
}
</script>

<template>
  <div class="py-4">
    <template v-if="!showResetForm">
      <h1 class="text-2xl font-bold text-dark mb-1">Bienvenido</h1>
      <p class="text-sm text-azul-gris mb-8">Ingresá a tu cuenta para continuar</p>

      <form @submit.prevent="submit" class="flex flex-col gap-4">
        <AppInput
          v-model="email"
          label="Email"
          type="email"
          placeholder="tu@email.com"
          icon="✉"
          required
        />
        <AppInput
          v-model="password"
          label="Contraseña"
          type="password"
          placeholder="••••••••"
          icon="🔒"
          required
        />

        <AppButton type="submit" :loading="auth.loading" full size="lg" class="mt-2">
          Ingresar
        </AppButton>
      </form>

      <button
        type="button"
        class="text-sm text-azul-gris hover:text-azul-acero mt-4 block"
        @click="showResetForm = true"
      >
        ¿Olvidaste la contraseña?
      </button>

      <p class="text-center text-sm text-azul-gris mt-6">
        ¿No tenés cuenta?
        <RouterLink to="/auth/register" class="text-azul-acero font-semibold hover:underline ml-1">
          Registrate
        </RouterLink>
      </p>
    </template>

    <template v-else>
      <h1 class="text-2xl font-bold text-dark mb-1">Recuperar contraseña</h1>
      <p class="text-sm text-azul-gris mb-8">Ingresá tu email para recibir un link de recuperación</p>

      <form @submit.prevent="handlePasswordReset" class="flex flex-col gap-4">
        <AppInput
          v-model="resetEmail"
          label="Email"
          type="email"
          placeholder="tu@email.com"
          icon="✉"
          required
        />

        <AppButton type="submit" full size="lg" :loading="resetLoading" :disabled="!resetEmail">
          Enviar link de recuperación
        </AppButton>
      </form>

      <button
        type="button"
        class="text-sm text-azul-gris hover:text-azul-acero mt-4 block"
        @click="showResetForm = false"
      >
        ← Volver al login
      </button>
    </template>
  </div>
</template>

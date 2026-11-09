<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/shared/composables/useToast'
import { toSpanishError } from '@/lib/errorMessages'
import AppButton from '@/shared/components/AppButton.vue'
import AppInput from '@/shared/components/AppInput.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, newPasswordError, passwordConfirmError } from '@/shared/utils/validation'

// Mismo texto del diseño, para el link que no sirve (vencido o ya usado)
const LINK_INVALIDO = 'El link de recuperación es inválido o expiró. Pedí uno nuevo.'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')
const isValidLink = ref(false)

// El link de recuperación llega de dos formas, según cómo esté configurado Supabase: con ?code= (PKCE)
// o con la sesión ya iniciada (supabase-js la toma sola de la dirección). Vencido o usado, no hay sesión.
onMounted(async () => {
  const code = route.query.code as string | undefined

  try {
    if (code) {
      const { error: err } = await supabase.auth.exchangeCodeForSession(code)
      if (err) {
        error.value = err.message ? toSpanishError(err.message) : LINK_INVALIDO
        return
      }
    } else {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        error.value = LINK_INVALIDO
        return
      }
    }
    isValidLink.value = true
  } catch (err) {
    error.value = 'Error al procesar el link'
  }
})

// La misma regla que al registrarse: al menos 8 caracteres, con letras y números
const { errors, touch, validate } = useFormErrors({
  password: () => newPasswordError(password.value),
  confirm: () => passwordConfirmError(password.value, confirmPassword.value)
})

async function handleResetPassword() {
  if (!(await validate())) return

  loading.value = true
  try {
    const { error: err } = await supabase.auth.updateUser({ password: password.value })
    if (err) throw new Error(err.message)

    toast.success('¡Contraseña actualizada!')
    // Cierra la sesión del link: se entra de nuevo con la contraseña nueva
    await supabase.auth.signOut()
    setTimeout(() => router.push('/auth/login'), 1500)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al actualizar contraseña')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-dark mb-2">Recuperar contraseña</h1>
    <p v-if="!error" class="text-sm text-azul-medio mb-6">Ingresá tu nueva contraseña</p>

    <template v-if="error">
      <div role="alert" class="mt-5 mb-4 flex items-start gap-2.5 rounded-2xl bg-red-500/10 px-3.5 py-3 text-red-700">
        <AppIcon name="alert-triangle" :size="18" class="mt-px" />
        <p class="text-[13px] leading-snug">{{ error }}</p>
      </div>
      <AppButton variant="secondary" full @click="router.push('/auth/login')">
        Volver a iniciar sesión
      </AppButton>
    </template>

    <form v-else-if="isValidLink" novalidate class="flex flex-col gap-4" @submit.prevent="handleResetPassword">
      <AppInput
        v-model="password"
        label="Nueva contraseña"
        type="password"
        placeholder="••••••••"
        hint="Al menos 8 caracteres, con letras y números"
        :error="errors.password"
        :maxlength="LIMITS.passwordMax"
        autocomplete="new-password"
        required
        @blur="touch('password')"
      />
      <AppInput
        v-model="confirmPassword"
        label="Confirmar contraseña"
        type="password"
        placeholder="••••••••"
        :error="errors.confirm"
        :maxlength="LIMITS.passwordMax"
        autocomplete="new-password"
        required
        @blur="touch('confirm')"
      />
      <AppButton type="submit" variant="secondary" full size="lg" :loading="loading">
        Actualizar contraseña
      </AppButton>
    </form>

    <div v-else class="flex items-center justify-center py-12">
      <div class="text-center">
        <div class="inline-block w-12 h-12 rounded-full bg-amarillo/10 flex items-center justify-center mb-4">
          <AppIcon name="hourglass" :size="24" class="text-amber-700" />
        </div>
        <p class="text-sm text-azul-medio">Verificando link...</p>
      </div>
    </div>
  </div>
</template>

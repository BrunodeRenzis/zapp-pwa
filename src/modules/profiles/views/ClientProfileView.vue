<script setup lang="ts">
import { ref, watch } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useRouter } from 'vue-router'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()
const router = useRouter()

const loading = ref(false)
const form = ref({
  full_name: auth.profile?.full_name ?? '',
  phone: auth.profile?.phone ?? '',
  city: auth.profile?.city ?? '',
  province: auth.profile?.province ?? '',
  address: auth.profile?.address ?? ''
})

watch(() => auth.profile, (p) => {
  if (p) {
    form.value = {
      full_name: p.full_name ?? '',
      phone: p.phone ?? '',
      city: p.city ?? '',
      province: p.province ?? '',
      address: p.address ?? ''
    }
  }
})

async function save() {
  loading.value = true
  try {
    await updateProfile({
      full_name: form.value.full_name,
      phone: form.value.phone || null,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null
    })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="px-4 py-6">
    <div class="flex items-center gap-4 mb-6">
      <div class="w-16 h-16 rounded-full bg-amarillo/20 flex items-center justify-center text-2xl font-bold text-amarillo-dark">
        {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
      </div>
      <div>
        <h1 class="text-xl font-bold text-dark">{{ auth.profile?.full_name }}</h1>
        <p class="text-sm text-azul-gris">Cliente · DNI {{ auth.profile?.dni }}</p>
      </div>
    </div>

    <!-- Mi plan -->
    <AppCard class="mt-6 mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">Mi plan</p>
          <p class="text-xs text-azul-medio mt-0.5">
            {{ auth.isPremium ? '⚡ Premium activo' : 'Gratuito' }}
          </p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline"
          @click="router.push('/client/plans')"
        >
          {{ auth.isPremium ? 'Ver plan' : 'Mejorar plan →' }}
        </button>
      </div>
    </AppCard>

    <!-- Favoritos -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">♥ Mis favoritos</p>
          <p class="text-xs text-azul-medio mt-0.5">Los profesionales que guardaste</p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline shrink-0 ml-3"
          @click="router.push('/client/search?tab=favoritos')"
        >
          Ver →
        </button>
      </div>
    </AppCard>

    <!-- Invitá y ganá -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">🎁 Invitá y ganá</p>
          <p class="text-xs text-azul-medio mt-0.5">10% de descuento por cada invitado que complete un trabajo</p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline shrink-0 ml-3"
          @click="router.push('/client/referrals')"
        >
          Invitar →
        </button>
      </div>
    </AppCard>

    <AppCard class="mb-4">
      <div class="flex items-center justify-between mb-3">
        <p class="text-sm text-azul-gris">Calificación</p>
        <p class="font-semibold text-dark">⭐ {{ Number(auth.profile?.rating_avg ?? 0).toFixed(1) }} ({{ auth.profile?.rating_count ?? 0 }} reseñas)</p>
      </div>
    </AppCard>

    <form @submit.prevent="save" class="flex flex-col gap-4">
      <AppInput v-model="form.full_name" label="Nombre completo" required />
      <AppInput v-model="form.phone" label="Teléfono" type="tel" />
      <div class="grid grid-cols-2 gap-3">
        <AppInput v-model="form.city" label="Ciudad" />
        <AppInput v-model="form.province" label="Provincia" />
      </div>
      <AppInput v-model="form.address" label="Dirección" />
      <AppButton type="submit" :loading="loading" full>Guardar cambios</AppButton>
    </form>

    <AppButton variant="danger" full class="mt-4" @click="logout">
      Cerrar sesión
    </AppButton>
  </div>
</template>

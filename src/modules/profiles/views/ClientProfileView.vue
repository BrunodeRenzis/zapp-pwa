<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, watch } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import AppInput from '@/shared/components/AppInput.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, onlyLetters, onlyPhone, fullNameError, phoneError, placeError, addressError } from '@/shared/utils/validation'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppCollapsible from '@/shared/components/AppCollapsible.vue'
import AppMenuRow from '@/shared/components/AppMenuRow.vue'
import AppSection from '@/shared/components/AppSection.vue'
import { useToast } from '@/shared/composables/useToast'
import ProfileAvatar from '@/modules/profiles/components/ProfileAvatar.vue'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()
const toast = useToast()

const loading = ref(false)
const editOpen = ref(false)

function profileToForm() {
  const p = auth.profile
  return {
    full_name: p?.full_name ?? '',
    phone: p?.phone ?? '',
    city: p?.city ?? '',
    province: p?.province ?? '',
    address: p?.address ?? ''
  }
}

const form = ref(profileToForm())

// Mismas reglas que al registrarse. Cada campo muestra su error al salir de él o al guardar.
const { errors, touch, validate, reset: resetErrors } = useFormErrors({
  full_name: () => fullNameError(form.value.full_name),
  phone: () => phoneError(form.value.phone),
  city: () => placeError(form.value.city, 'ciudad'),
  province: () => placeError(form.value.province, 'provincia'),
  address: () => addressError(form.value.address)
})
const tidy = (v: string) => v.trim().replace(/\s+/g, ' ')

watch(() => auth.profile, (p) => {
  if (p && !editOpen.value) form.value = profileToForm()
})

function cancelEdit() {
  form.value = profileToForm()
  resetErrors()
  editOpen.value = false
}

async function save() {
  if (!(await validate())) return
  loading.value = true
  try {
    await updateProfile({
      full_name: tidy(form.value.full_name),
      phone: tidy(form.value.phone) || null,
      city: tidy(form.value.city) || null,
      province: tidy(form.value.province) || null,
      address: tidy(form.value.address) || null
    })
    editOpen.value = false
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos guardar los cambios.')
  } finally {
    loading.value = false
  }
}
</script>

<template>

  <div class="px-4 py-6 flex flex-col gap-6">
    <div class="flex items-center gap-3">
      <ProfileAvatar :name="auth.profile?.full_name" :url="auth.profile?.avatar_url" tone="amarillo" />
      <div class="flex-1 min-w-0">
        <h1 class="text-xl font-bold text-dark leading-tight line-clamp-2 break-words">{{ auth.profile?.full_name }}</h1>
        <p class="text-sm text-azul-medio">Cliente</p>
      </div>
      <div class="shrink-0 text-right">
        <template v-if="auth.profile?.rating_count">
          <p class="text-lg font-bold text-dark leading-tight">
            <AppIcon name="star" :size="16" filled class="inline-block text-amarillo align-[-2px]" /> {{ Number(auth.profile.rating_avg ?? 0).toFixed(1) }}
          </p>
          <p class="text-xs text-azul-medio">
            {{ auth.profile.rating_count }} reseña{{ auth.profile.rating_count === 1 ? '' : 's' }}
          </p>
        </template>
        <p v-else class="text-xs text-azul-medio">Sin reseñas<br />todavía</p>
      </div>
    </div>

    <AppSection title="Mi actividad">
      <AppCard :padding="false" class="overflow-hidden divide-y divide-azul-gris/10">
        <AppMenuRow
          to="/client/plans"
          tone="amarillo"
          title="Mi plan"
          :subtitle="auth.isPremium ? 'Premium activo · Ver mi suscripción' : 'Gratuito · Pasate a Premium'"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>
          </template>
        </AppMenuRow>
        <AppMenuRow
          to="/client/search?tab=favoritos"
          tone="rojo"
          title="Mis favoritos"
          subtitle="Los profesionales que guardaste"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
          </template>
        </AppMenuRow>
        <AppMenuRow
          to="/client/referrals"
          tone="terracota"
          title="Invitá y ganá"
          subtitle="10% de descuento por cada invitado que complete un trabajo"
        >
          <template #icon>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></svg>
          </template>
        </AppMenuRow>
      </AppCard>
    </AppSection>

    <AppSection title="Mi cuenta">
      <AppCollapsible v-model:open="editOpen" title="Mis datos" subtitle="Nombre, teléfono y dirección">
        <template #icon>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5" /><path d="M20 21a8 8 0 0 0-16 0" /></svg>
        </template>
        <form novalidate @submit.prevent="save" class="flex flex-col gap-4">
          <AppInput
            :model-value="form.full_name"
            label="Nombre completo"
            :error="errors.full_name"
            :maxlength="LIMITS.fullName"
            autocomplete="name"
            required
            @update:model-value="form.full_name = onlyLetters($event)"
            @blur="touch('full_name')"
          />
          <AppInput
            :model-value="form.phone"
            label="Teléfono"
            type="tel"
            hint="Con código de área"
            :error="errors.phone"
            :maxlength="20"
            autocomplete="tel"
            @update:model-value="form.phone = onlyPhone($event)"
            @blur="touch('phone')"
          />
          <div class="grid grid-cols-2 gap-3">
            <AppInput
              :model-value="form.city"
              label="Ciudad"
              :error="errors.city"
              :maxlength="LIMITS.place"
              autocomplete="address-level2"
              required
              @update:model-value="form.city = onlyLetters($event)"
              @blur="touch('city')"
            />
            <AppInput
              :model-value="form.province"
              label="Provincia"
              :error="errors.province"
              :maxlength="LIMITS.place"
              autocomplete="address-level1"
              required
              @update:model-value="form.province = onlyLetters($event)"
              @blur="touch('province')"
            />
          </div>
          <AppInput
            v-model="form.address"
            label="Dirección"
            :error="errors.address"
            :maxlength="LIMITS.address"
            autocomplete="street-address"
            required
            @blur="touch('address')"
          />
          <div class="flex gap-3">
            <AppButton variant="ghost" class="shrink-0" @click="cancelEdit">Cancelar</AppButton>
            <AppButton type="submit" :loading="loading" class="flex-1">Guardar cambios</AppButton>
          </div>
        </form>
      </AppCollapsible>
    </AppSection>

    <AppButton variant="danger-outline" full @click="logout">
      Cerrar sesión
    </AppButton>
  </div>
</template>

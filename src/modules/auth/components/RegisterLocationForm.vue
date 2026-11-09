<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref } from 'vue'
import type { UserRole } from '@/types/database'
import type { RegisterLocationForm } from '@/modules/auth/types'
import { useGeolocation } from '@/shared/composables/useGeolocation'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, onlyLetters, placeError, addressError } from '@/shared/utils/validation'

const props = defineProps<{ modelValue: RegisterLocationForm; role: UserRole }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterLocationForm] }>()

// Cada campo muestra su error al salir de él o al tocar "Continuar" (validate, desde RegisterView).
// También atrapa lo que completa el GPS si viene con números.
const { errors, touch, validate } = useFormErrors({
  city: () => placeError(props.modelValue.city, 'ciudad'),
  province: () => placeError(props.modelValue.province, 'provincia'),
  address: () => addressError(props.modelValue.address)
})
defineExpose({ validate })

const { getCurrentPosition, reverseGeocode, loading: geoLoading } = useGeolocation()
const geoError = ref('')

function update(field: keyof RegisterLocationForm, value: string | number | null) {
  let clean = value
  if ((field === 'city' || field === 'province') && typeof value === 'string') {
    clean = onlyLetters(value)
  }
  emit('update:modelValue', { ...props.modelValue, [field]: clean })
}

async function useGPS() {
  geoError.value = ''
  const coords = await getCurrentPosition()
  if (!coords) {
    geoError.value = 'No se pudo obtener la ubicación. Completá manualmente.'
    return
  }
  update('latitude', coords.latitude)
  update('longitude', coords.longitude)

  const geo = await reverseGeocode(coords.latitude, coords.longitude)
  if (geo) {
    emit('update:modelValue', {
      ...props.modelValue,
      latitude: coords.latitude,
      longitude: coords.longitude,
      city: geo.city,
      province: geo.province,
      address: geo.addr
    })
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">Tu ubicación</h2>
    <p class="text-sm text-azul-medio text-center -mt-2">
      Usamos tu ubicación para mostrarte {{ role === 'professional' ? 'clientes' : 'profesionales' }} cercanos
    </p>

    <AppButton variant="ghost" type="button" :loading="geoLoading" @click="useGPS">
      <AppIcon name="map-pin" :size="16" />
      Usar mi ubicación actual
    </AppButton>

    <p v-if="geoError" class="text-xs text-red-500">{{ geoError }}</p>
    <p v-if="modelValue.latitude" class="flex items-center gap-1 text-xs text-green-600 font-medium">
      <AppIcon name="check" :size="14" class="stroke-[2.5]" />
      Ubicación detectada ({{ modelValue.city || 'OK' }})
    </p>

    <div class="grid grid-cols-2 gap-3">
      <AppInput
        :model-value="modelValue.city"
        label="Ciudad"
        placeholder="Buenos Aires"
        :error="errors.city"
        :maxlength="LIMITS.place"
        autocomplete="address-level2"
        required
        @update:model-value="update('city', $event)"
        @blur="touch('city')"
      />
      <AppInput
        :model-value="modelValue.province"
        label="Provincia"
        placeholder="Buenos Aires"
        :error="errors.province"
        :maxlength="LIMITS.place"
        autocomplete="address-level1"
        required
        @update:model-value="update('province', $event)"
        @blur="touch('province')"
      />
    </div>
    <AppInput
      :model-value="modelValue.address"
      label="Dirección"
      placeholder="Av. Corrientes 1234"
      :error="errors.address"
      :maxlength="LIMITS.address"
      autocomplete="street-address"
      required
      @update:model-value="update('address', $event)"
      @blur="touch('address')"
    />
  </div>
</template>

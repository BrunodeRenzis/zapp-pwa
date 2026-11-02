<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed } from 'vue'
import type { UserRole } from '@/types/database'
import type { RegisterLocationForm } from '@/modules/auth/types'
import { useGeolocation } from '@/shared/composables/useGeolocation'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'

const props = defineProps<{ modelValue: RegisterLocationForm; role: UserRole }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterLocationForm] }>()

// 2da capa de validación (ej: si el GPS autocompleta con números)
const cityError = computed(() =>
  /\d/.test(props.modelValue.city) ? 'La ciudad no puede contener números.' : undefined
)
const provinceError = computed(() =>
  /\d/.test(props.modelValue.province) ? 'La provincia no puede contener números.' : undefined
)

const { getCurrentPosition, reverseGeocode, loading: geoLoading } = useGeolocation()
const geoError = ref('')

// Solo letras, espacios y acentos (sin números ni símbolos)
const onlyLetters = (v: string) => v.replace(/[^\p{L}\s'.-]/gu, '')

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
        :error="cityError"
        required
        @update:model-value="update('city', $event)"
      />
      <AppInput
        :model-value="modelValue.province"
        label="Provincia"
        placeholder="Buenos Aires"
        :error="provinceError"
        required
        @update:model-value="update('province', $event)"
      />
    </div>
    <AppInput
      :model-value="modelValue.address"
      label="Dirección"
      placeholder="Av. Corrientes 1234"
      required
      @update:model-value="update('address', $event)"
    />
  </div>
</template>

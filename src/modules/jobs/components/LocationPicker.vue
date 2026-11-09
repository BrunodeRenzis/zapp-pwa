<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/utils/icons'
import { ref, onUnmounted, watch } from 'vue'
import type { CreateJobForm } from '@/modules/jobs/types'
import { useGeolocation } from '@/shared/composables/useGeolocation'
import AppButton from '@/shared/components/AppButton.vue'
import AppInput from '@/shared/components/AppInput.vue'
import { LIMITS, onlyLetters } from '@/shared/utils/validation'

// errors: los de ciudad, provincia y dirección (los calcula la pantalla que lo usa)
const props = defineProps<{
  modelValue: CreateJobForm
  errors?: { city?: string; province?: string; address?: string }
}>()
const emit = defineEmits<{
  'update:modelValue': [v: CreateJobForm]
  blur: [field: 'city' | 'province' | 'address']
}>()

const { getCurrentPosition, reverseGeocode, loading: geoLoading } = useGeolocation()
const mapContainer = ref<HTMLDivElement | null>(null)
const mapError = ref('')
// Los campos de dirección aparecen recién al tocar "Usar mi ubicación actual"
const revealed = ref(false)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let leafletMap: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let marker: any = null

function update(field: keyof CreateJobForm, value: string | number | null) {
  emit('update:modelValue', { ...props.modelValue, [field]: value })
}

// Si falta la ciudad o la provincia (o vinieron mal del GPS), se muestran los campos para corregirlas
watch(
  () => !!(props.errors?.city || props.errors?.province || props.errors?.address),
  (hasError) => { if (hasError) revealed.value = true }
)

async function initMap(lat: number, lng: number) {
  if (!mapContainer.value) return
  const L = await import('leaflet')
  await import('leaflet/dist/leaflet.css')

  if (leafletMap) { leafletMap.remove(); leafletMap = null }

  leafletMap = L.map(mapContainer.value).setView([lat, lng], 14)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
  }).addTo(leafletMap)

  const icon = L.divIcon({
    html: '<div class="w-8 h-8 bg-amarillo rounded-full border-2 border-dark flex items-center justify-center shadow-lg text-dark"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS['map-pin'] + '</svg></div>',
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 32]
  })

  marker = L.marker([lat, lng], { icon, draggable: true }).addTo(leafletMap)
  marker.on('dragend', async () => {
    const pos = marker.getLatLng()
    update('latitude', pos.lat)
    update('longitude', pos.lng)
    const geo = await reverseGeocode(pos.lat, pos.lng)
    if (geo) {
      emit('update:modelValue', {
        ...props.modelValue,
        latitude: pos.lat,
        longitude: pos.lng,
        city: geo.city,
        province: geo.province,
        address: geo.addr
      })
    }
  })
}

async function useGPS() {
  mapError.value = ''
  revealed.value = true
  const coords = await getCurrentPosition()
  if (!coords) { mapError.value = 'No se pudo obtener la ubicación.'; return }
  const geo = await reverseGeocode(coords.latitude, coords.longitude)
  emit('update:modelValue', {
    ...props.modelValue,
    latitude: coords.latitude,
    longitude: coords.longitude,
    city: geo?.city ?? props.modelValue.city,
    province: geo?.province ?? props.modelValue.province,
    address: geo?.addr ?? props.modelValue.address
  })
}

watch(
  () => ({ lat: props.modelValue.latitude, lng: props.modelValue.longitude }),
  ({ lat, lng }) => { if (lat && lng) initMap(lat, lng) },
  { immediate: true }
)

onUnmounted(() => { if (leafletMap) { leafletMap.remove(); leafletMap = null } })
</script>

<template>
  <div class="flex flex-col gap-3">
    <AppButton variant="ghost" type="button" :loading="geoLoading" @click="useGPS">
      <AppIcon name="map-pin" :size="16" />
      Usar mi ubicación actual
    </AppButton>
    <p v-if="mapError" class="text-xs text-red-500">{{ mapError }}</p>

    <div v-if="modelValue.latitude" ref="mapContainer" class="w-full h-40 rounded-xl overflow-hidden border border-azul-medio/20" />

    <template v-if="revealed">
      <div class="grid grid-cols-2 gap-3">
        <AppInput
          :model-value="modelValue.city"
          label="Ciudad"
          placeholder="Buenos Aires"
          :error="errors?.city"
          :maxlength="LIMITS.place"
          required
          @update:model-value="update('city', onlyLetters($event))"
          @blur="emit('blur', 'city')"
        />
        <AppInput
          :model-value="modelValue.province"
          label="Provincia"
          placeholder="Buenos Aires"
          :error="errors?.province"
          :maxlength="LIMITS.place"
          required
          @update:model-value="update('province', onlyLetters($event))"
          @blur="emit('blur', 'province')"
        />
      </div>
      <AppInput
        :model-value="modelValue.address"
        label="Dirección"
        placeholder="Av. Corrientes 1234"
        :error="errors?.address"
        :maxlength="LIMITS.address"
        @update:model-value="update('address', $event)"
        @blur="emit('blur', 'address')"
      />
    </template>
  </div>
</template>

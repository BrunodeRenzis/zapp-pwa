import { ref } from 'vue'

export interface Coordinates {
  latitude: number
  longitude: number
}

export function useGeolocation() {
  const coords = ref<Coordinates | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function getCurrentPosition(): Promise<Coordinates | null> {
    if (!('geolocation' in navigator)) {
      error.value = 'La geolocalización no está disponible en este dispositivo'
      return null
    }

    loading.value = true
    error.value = null

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          coords.value = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          }
          loading.value = false
          resolve(coords.value)
        },
        (err) => {
          loading.value = false
          error.value = err.code === 1
            ? 'Permiso de ubicación denegado'
            : 'No se pudo obtener la ubicación'
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      )
    })
  }

  async function reverseGeocode(lat: number, lng: number): Promise<{ city: string; province: string; addr: string } | null> {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
        { headers: { 'Accept-Language': 'es' } }
      )
      const data = await res.json()
      const addr = data.address
      return {
        city: addr.city || addr.town || addr.village || addr.county || '',
        province: addr.state || '',
        addr: data.display_name?.split(',').slice(0, 2).join(',').trim() || ''
      }
    } catch {
      return null
    }
  }

  return { coords, loading, error, getCurrentPosition, reverseGeocode }
}

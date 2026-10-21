<script setup lang="ts">
import { ref } from 'vue'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useToast } from '@/shared/composables/useToast'
import AppIcon from '@/shared/components/AppIcon.vue'

// Foto de perfil propia (Mi perfil): tocándola se elige una imagen y se sube.
// El bucket `avatars` acepta JPG, PNG o WEBP de hasta 5 MB (supabase-setup.sql).
const props = withDefaults(defineProps<{
  name?: string | null
  url?: string | null
  tone?: 'terracota' | 'amarillo'
  // Llama la atención sobre la cámara (se llegó desde "Completá tu perfil")
  highlight?: boolean
}>(), {
  tone: 'terracota'
})

const { uploadAvatar, updateProfile } = useProfiles()
const toast = useToast()
const input = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

async function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = '' // permite volver a elegir la misma foto
  if (!file) return
  if (!TYPES.includes(file.type)) { toast.error('Usá una foto JPG, PNG o WEBP.'); return }
  if (file.size > MAX_BYTES) { toast.error('La foto tiene que pesar menos de 5 MB.'); return }

  uploading.value = true
  try {
    const url = await uploadAvatar(file)
    if (!url) return
    // ?v=…: el archivo se guarda siempre con el mismo nombre; así el navegador
    // no sigue mostrando la foto anterior
    await updateProfile({ avatar_url: `${url}?v=${Date.now()}` })
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'No pudimos guardar la foto.')
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <button
    type="button"
    class="relative w-16 h-16 shrink-0 rounded-full active:scale-95 transition-transform"
    :aria-label="props.url ? 'Cambiar foto de perfil' : 'Agregar foto de perfil'"
    :disabled="uploading"
    @click="input?.click()"
  >
    <span
      class="w-full h-full rounded-full flex items-center justify-center text-2xl font-bold overflow-hidden"
      :class="tone === 'amarillo' ? 'bg-amarillo/20 text-amarillo-dark' : 'bg-terracota/20 text-terracota'"
    >
      <img v-if="props.url" :src="props.url" class="w-full h-full object-cover" alt="" />
      <template v-else>{{ name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
    </span>
    <span v-if="uploading" class="absolute inset-0 rounded-full bg-dark/40 flex items-center justify-center">
      <svg class="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    </span>
    <span
      class="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-azul-acero text-white flex items-center justify-center ring-2 ring-crema"
      :class="highlight ? 'animate-bounce' : ''"
    >
      <AppIcon name="camera" :size="13" />
    </span>
    <input ref="input" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" @change="onPick" />
  </button>
</template>

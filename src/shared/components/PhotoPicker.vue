<script setup lang="ts">
import { ref, watch } from 'vue'
import BrandCorners from './BrandCorners.vue'
import { useToast } from '@/shared/composables/useToast'
import { imageFileError, PHOTO_MAX_MB } from '@/shared/utils/validation'
import AppIcon from './AppIcon.vue'

const props = withDefaults(defineProps<{ max?: number }>(), { max: 3 })
const files = defineModel<File[]>({ required: true })

const input = ref<HTMLInputElement | null>(null)
const previews = ref<string[]>([])

watch(files, (lista, _, onCleanup) => {
  const urls = lista.map(file => URL.createObjectURL(file))
  previews.value = urls
  onCleanup(() => urls.forEach(url => URL.revokeObjectURL(url)))
}, { immediate: true })

const toast = useToast()

function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  const picked = Array.from(el.files ?? [])
  const ok = picked.filter(file => !imageFileError(file))
  const rejected = picked.length - ok.length
  if (rejected) {
    const first = picked.find(file => imageFileError(file))!
    toast.warning(rejected === 1
      ? `${imageFileError(first)} Elegí otra (fotos de hasta ${PHOTO_MAX_MB} MB).`
      : `${rejected} archivos no se agregaron: tienen que ser fotos de hasta ${PHOTO_MAX_MB} MB.`)
  }
  files.value = [...files.value, ...ok].slice(0, props.max)
  el.value = ''
}

function remove(i: number) {
  files.value = files.value.filter((_, j) => j !== i)
}
</script>

<template>
  <div>
    <input ref="input" type="file" accept="image/*" multiple class="hidden" @change="onPick" />
    <div class="grid grid-cols-3 gap-2.5">
      <div v-for="(src, i) in previews" :key="src" class="relative aspect-square overflow-hidden border border-azul-medio/15">
        <img :src="src" class="w-full h-full object-cover" alt="" />
        <button
          type="button"
          class="absolute top-1 right-1 w-5 h-5 rounded-button bg-dark/70 text-white flex items-center justify-center"
          aria-label="Quitar foto"
          @click="remove(i)"
        >
          <AppIcon name="x-grueso" :size="12" />
        </button>
      </div>

      <button
        v-if="files.length < max"
        type="button"
        class="relative aspect-square border-[1.5px] border-dashed border-azul-medio/55 bg-azul-medio/8 flex flex-col items-center justify-center gap-1 text-azul-medio/85 active:scale-95 transition-transform"
        @click="input?.click()"
      >
        <BrandCorners />
        <AppIcon name="camera-fino" :size="22" />
        <span class="text-[10px] font-medium">Agregar foto</span>
      </button>
    </div>
  </div>
</template>

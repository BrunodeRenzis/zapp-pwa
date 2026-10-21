<script setup lang="ts">
import { ref } from 'vue'

export interface CarouselPhoto {
  url: string
  label?: string
}

defineProps<{
  photos: CarouselPhoto[]
}>()

const currentIndex = ref(0)
const containerRef = ref<HTMLElement | null>(null)

function onScroll() {
  if (!containerRef.value) return
  const { scrollLeft, clientWidth } = containerRef.value
  currentIndex.value = Math.round(scrollLeft / clientWidth)
}

function goTo(index: number) {
  if (!containerRef.value) return
  containerRef.value.scrollTo({ left: index * containerRef.value.clientWidth, behavior: 'smooth' })
}
</script>

<template>
  <div>
    <div
      ref="containerRef"
      class="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide rounded-xl"
      @scroll="onScroll"
    >
      <div
        v-for="(photo, i) in photos"
        :key="i"
        class="snap-start shrink-0 w-full relative"
      >
        <img
          :src="photo.url"
          :alt="`Foto ${i + 1}`"
          class="w-full h-72 object-cover"
        />
        <span
          v-if="photo.label"
          class="absolute top-3 left-3 text-xs font-bold px-2.5 py-1 rounded-full bg-black/50 text-white backdrop-blur-sm"
        >
          {{ photo.label }}
        </span>
        <span class="absolute bottom-3 right-3 text-xs bg-black/40 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
          {{ i + 1 }} / {{ photos.length }}
        </span>
      </div>
    </div>

    <div v-if="photos.length > 1" class="flex justify-center gap-1.5 mt-3">
      <button
        v-for="(_, i) in photos"
        :key="i"
        type="button"
        :class="[
          'rounded-button transition-all duration-200',
          currentIndex === i ? 'w-5 h-1.5 bg-azul-acero' : 'w-1.5 h-1.5 bg-azul-medio/30'
        ]"
        @click="goTo(i)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
import type { Certifications } from '@/types/database'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'
import CertificationCard from './CertificationCard.vue'

// Acreditaciones de un profesional: botones por rubro (con el mismo formato que
// "Mis rubros"; con un solo rubro no aparecen) y un carrusel de tarjetas.
// Se usa en Mi perfil (`owner`) y en el perfil público.
const props = defineProps<{
  certifications: Certifications[]
  categories: { id: string; name: string }[]
  owner?: boolean
  refetch?: () => Promise<void>
}>()
// Volver a subir una acreditación rechazada (solo en Mi perfil)
defineEmits<{ replace: [certification: Certifications] }>()

// Arranca en el primer rubro que tenga acreditaciones cargadas
const selected = ref<string | null>(null)
watch(
  () => props.categories,
  cats => {
    if (cats.some(c => c.id === selected.value)) return
    const withCerts = cats.find(c => props.certifications.some(cert => cert.category_id === c.id))
    selected.value = (withCerts ?? cats[0])?.id ?? null
  },
  { immediate: true, deep: true }
)

const visible = computed(() =>
  selected.value ? props.certifications.filter(c => c.category_id === selected.value) : props.certifications
)
</script>

<template>
  <div>
    <div v-if="categories.length > 1" class="flex flex-wrap gap-2 mb-3" role="group" aria-label="Rubro de la acreditación">
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-button text-xs font-medium border transition-all"
        :class="selected === cat.id
          ? 'bg-terracota text-white border-terracota'
          : 'bg-white text-azul-medio border-azul-medio/25 hover:border-terracota/50'"
        :aria-pressed="selected === cat.id"
        @click="selected = cat.id"
      >
        <CategoryIcon :name="cat.name" />
        {{ cat.name }}
      </button>
    </div>

    <p v-if="!visible.length" class="text-xs text-azul-medio">Todavía no hay acreditaciones para este rubro.</p>
    <Swiper
      v-else
      :key="selected ?? 'todas'"
      :modules="[Pagination]"
      :pagination="visible.length > 1 ? { clickable: true } : false"
      :space-between="12"
      :slides-per-view="1"
      class="certifications-swiper"
      :class="{ 'con-puntos': visible.length > 1 }"
    >
      <SwiperSlide v-for="certification in visible" :key="certification.id">
        <CertificationCard @create="refetch?.()" :certification="certification" :owner="owner" @replace="$emit('replace', $event)" />
      </SwiperSlide>
    </Swiper>
  </div>
</template>

<style scoped>
/* Puntos del carrusel con los colores de la app */
.certifications-swiper {
  --swiper-pagination-color: var(--color-azul-acero);
  --swiper-pagination-bullet-inactive-color: var(--color-azul-medio);
  --swiper-pagination-bottom: 2px;
}
/* Lugar para los puntos debajo de las tarjetas (con una clase de Tailwind no
   alcanza: el CSS de Swiper pone padding: 0 y le gana) */
.certifications-swiper.con-puntos {
  padding-bottom: 26px;
}
</style>

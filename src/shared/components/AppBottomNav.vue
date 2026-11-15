<script setup lang="ts">
interface NavItem {
  name: string
  to: string
  label: string
  path: string
  badge?: number
}

defineProps<{ items: NavItem[]; active: string }>()
</script>

<template>
  <nav class="shrink-0 z-30 bg-azul-acero pb-safe" aria-label="Navegación principal">
    <div class="flex">
      <RouterLink
        v-for="item in items"
        :key="item.name"
        :to="item.to"
        class="flex-1 h-[60px] flex flex-col items-center justify-center gap-1 transition-colors"
        :class="active === item.name ? 'text-white' : 'text-white/80 hover:text-white'"
        :aria-current="active === item.name ? 'page' : undefined"
      >
        <span
          class="relative flex items-center justify-center w-14 h-7 rounded-button transition-colors"
          :class="active === item.name ? 'bg-amarillo text-dark' : ''"
        >
          <span
            v-if="item.badge"
            class="absolute -top-0.5 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-azul-acero text-[10px] font-bold flex items-center justify-center ring-2 ring-azul-acero"
          >
            {{ item.badge > 9 ? '9+' : item.badge }}
            <span class="sr-only">sin leer</span>
          </span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path :d="item.path" />
          </svg>
        </span>
        <span class="text-[10px]" :class="active === item.name ? 'font-bold' : 'font-semibold'">{{ item.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
// Barra de navegación de abajo (cliente y profesional). Va en el azul primario
// de la marca, igual que la cabecera. Colores elegidos por contraste:
//   · no seleccionada: blanco al 80% sobre azul  → 5:1
//   · seleccionada: ícono sobre píldora amarilla (texto oscuro → 8,7:1) y
//     etiqueta en blanco pleno
// (el terracota sobre blanco daba 3:1, poco para un texto de 10px).
// Alto fijo de 60px: las barras fijas de algunas pantallas (ej. "Contactar" en
// el perfil de un profesional) se ubican justo encima con bottom-[60px].
interface NavItem {
  name: string
  to: string
  label: string
  path: string // trazo SVG del ícono (viewBox 24x24)
  badge?: number // contador sobre el ícono (ej. conversaciones con mensajes nuevos)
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
          <!-- Contador: blanco con texto azul, se lee sobre la barra y sobre la píldora -->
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

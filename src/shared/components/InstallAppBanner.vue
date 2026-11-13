<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import { usePwaInstall } from '@/shared/composables/usePwaInstall'
import { useRoute } from 'vue-router'
import { useToast } from '@/shared/composables/useToast'

// Aviso para instalar Zapp cuando se usa desde el navegador (ver usePwaInstall).
// Va debajo de la barra de arriba en todas las pantallas, menos en la de instalar.
const { mode, install, hide } = usePwaInstall()
const toast = useToast()
const route = useRoute()

async function onInstall() {
  if (await install()) toast.success('Listo, Zapp quedó instalada. La encontrás entre tus apps.')
}
</script>

<template>
  <aside
    v-if="mode && route.name !== 'install'"
    aria-label="Instalar Zapp"
    class="shrink-0 flex items-center gap-3 px-4 py-2.5 bg-white border-b border-azul-medio/15"
  >
    <span class="w-9 h-9 rounded-xl bg-amarillo/25 text-dark flex items-center justify-center shrink-0">
      <AppIcon name="download" :size="18" />
    </span>

    <div class="flex-1 min-w-0">
      <p class="text-sm font-semibold text-dark">Instalá la aplicación</p>
      <p v-if="mode === 'prompt'" class="text-xs text-azul-medio leading-snug">
        Entrá desde un ícono, sin abrir el navegador.
      </p>
      <p v-else class="text-xs text-azul-medio leading-snug">
        Tocá <AppIcon name="share" :size="13" class="inline-block align-[-2px]" /> <strong class="font-semibold">Compartir</strong>
        y después <AppIcon name="square-plus" :size="13" class="inline-block align-[-2px]" /> <strong class="font-semibold">Agregar a inicio</strong>.
      </p>
    </div>

    <AppButton v-if="mode === 'prompt'" size="sm" @click="onInstall">Instalar</AppButton>
    <button
      type="button"
      aria-label="Cerrar el aviso de instalación"
      class="w-8 h-8 -mr-1.5 rounded-full flex items-center justify-center text-azul-medio hover:bg-crema shrink-0"
      @click="hide"
    >
      <AppIcon name="x" :size="16" />
    </button>
  </aside>
</template>

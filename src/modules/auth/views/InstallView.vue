<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import { usePwaInstall } from '@/shared/composables/usePwaInstall'
import { useToast } from '@/shared/composables/useToast'

// Pantalla "Instalá la aplicación": a esta lleva el botón de iPhone de la landing.
//  - Android y computadora: botón grande que abre la ventana de instalación del navegador.
//  - iPhone: los pasos para agregarla a la pantalla de inicio desde Safari.
//  - Otros navegadores: cómo buscar la opción en el menú.
const { isInstalled, canPrompt, isIos, install } = usePwaInstall()
const toast = useToast()

// El navegador avisa que se puede instalar un momento después de abrir la página:
// hasta entonces no se muestra el texto para navegadores sin botón
const checked = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
onMounted(() => { timer = setTimeout(() => { checked.value = true }, 1500) })
onUnmounted(() => clearTimeout(timer))

const installing = ref(false)
async function onInstall() {
  installing.value = true
  try {
    if (await install()) toast.success('Listo, Zapp quedó instalada. La encontrás entre tus apps.')
  } finally {
    installing.value = false
  }
}
</script>

<template>
  <div class="flex flex-col items-center text-center gap-5 pt-29">
    <div>
      <h1 class="text-2xl font-bold text-dark mb-1">Instalá la aplicación</h1>
      <p class="text-sm text-azul-medio">
        Tenela en tu celular como cualquier app: se abre desde un ícono, sin la barra del navegador.
      </p>
    </div>

    <!-- Ya instalada (o recién instalada) -->
    <p v-if="isInstalled" class="w-full rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm text-dark">
      <AppIcon name="check-circle" :size="16" class="inline-block align-[-3px] mr-1 text-green-700" />
      Zapp ya está instalada. Abrila desde su ícono, entre tus apps.
    </p>

    <!-- Android y computadora (Chrome, Edge) -->
    <AppButton v-else-if="canPrompt" variant="secondary" size="lg" full :loading="installing" @click="onInstall">
      <AppIcon name="download" :size="18" />
      Instalar Zapp
    </AppButton>

    <!-- iPhone y iPad -->
    <ol v-else-if="isIos" class="w-full flex flex-col gap-3 text-left text-sm text-dark">
      <li class="flex items-start gap-3 rounded-xl bg-white border border-azul-medio/15 px-4 py-3">
        <span class="w-6 h-6 rounded-full bg-azul-acero text-white text-xs font-bold flex items-center justify-center shrink-0">1</span>
        <span>
          Tocá <AppIcon name="share" :size="15" class="inline-block align-[-3px] text-azul-acero" /> <strong class="font-semibold">Compartir</strong>,
          en la barra de Safari.
        </span>
      </li>
      <li class="flex items-start gap-3 rounded-xl bg-white border border-azul-medio/15 px-4 py-3">
        <span class="w-6 h-6 rounded-full bg-azul-acero text-white text-xs font-bold flex items-center justify-center shrink-0">2</span>
        <span>
          Elegí <AppIcon name="square-plus" :size="15" class="inline-block align-[-3px] text-azul-acero" /> <strong class="font-semibold">Agregar a inicio</strong>.
          Si no aparece, deslizá la lista hacia arriba.
        </span>
      </li>
      <li class="flex items-start gap-3 rounded-xl bg-white border border-azul-medio/15 px-4 py-3">
        <span class="w-6 h-6 rounded-full bg-azul-acero text-white text-xs font-bold flex items-center justify-center shrink-0">3</span>
        <span>Tocá <strong class="font-semibold">Agregar</strong>, arriba a la derecha.</span>
      </li>
    </ol>

    <!-- Navegadores sin botón de instalar (Firefox, por ejemplo) -->
    <p v-else-if="checked" class="w-full rounded-xl bg-white border border-azul-medio/15 px-4 py-3 text-sm text-dark">
      Abrí el menú del navegador
      <AppIcon name="more" :size="15" class="inline-block align-[-3px] rotate-90 text-azul-acero" />
      y elegí <strong class="font-semibold">Instalar app</strong> o <strong class="font-semibold">Agregar a la pantalla de inicio</strong>.
    </p>

    <AppSpinner v-else size="sm" />

    <RouterLink to="/auth/login" class="text-sm font-semibold text-azul-acero hover:underline">
      {{ isInstalled ? 'Entrar a Zapp' : 'Seguir en el navegador' }}
    </RouterLink>
  </div>
</template>

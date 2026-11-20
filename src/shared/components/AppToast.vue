<script setup lang="ts">
import { useToast } from '@/shared/composables/useToast'
import AppIcon from '@/shared/components/AppIcon.vue'
import type { IconName } from '@/shared/utils/icons'

const { toasts, remove } = useToast()

const icons: Record<string, IconName> = {
  success: 'check',
  error: 'x',
  warning: 'alert-triangle',
  info: 'info'
}

const colors: Record<string, string> = {
  success: 'bg-green-600 text-white',
  error: 'bg-red-500 text-white',
  warning: 'bg-amarillo text-dark',
  info: 'bg-azul-acero text-white'
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-4 right-4 left-4 sm:left-auto sm:w-80 z-[60] flex flex-col gap-2 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 translate-y-2 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0 scale-95"
      >
        <button
          v-for="toast in toasts"
          :key="toast.id"
          type="button"
          :class="['w-full text-left flex items-start gap-3 rounded-xl px-4 py-3 shadow-lg pointer-events-auto cursor-pointer', colors[toast.type]]"
          @click="remove(toast.id)"
        >
          <AppIcon :name="icons[toast.type] ?? 'info'" :size="18" class="mt-px" />
          <span class="text-sm leading-snug">{{ toast.message }}</span>
          <span class="sr-only">(tocá para cerrar)</span>
        </button>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

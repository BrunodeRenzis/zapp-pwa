<script setup lang="ts">
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline' | 'terracota'
type Size = 'sm' | 'md' | 'lg'

const props = withDefaults(defineProps<{
  variant?: Variant
  size?: Size
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  full?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  type: 'button'
})
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    :class="[
      'inline-flex items-center justify-center gap-2 rounded-button font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed',
      full ? 'w-full' : '',
      {
        'bg-amarillo hover:bg-amarillo-dark text-dark focus-visible:ring-amarillo': variant === 'primary',
        'bg-azul-acero hover:bg-azul-acero-dark text-white focus-visible:ring-azul-acero': variant === 'secondary',
        'bg-terracota hover:bg-terracota-dark text-white focus-visible:ring-terracota': variant === 'terracota',
        'bg-transparent hover:bg-crema-dark text-azul-medio focus-visible:ring-azul-medio border border-current': variant === 'ghost',
        'bg-red-500 hover:bg-red-600 text-white focus-visible:ring-red-500': variant === 'danger',
        'bg-transparent hover:bg-red-50 text-red-600 border border-red-500/50 focus-visible:ring-red-500': variant === 'danger-outline',
        'px-3 py-1.5 text-sm': size === 'sm',
        'px-4 py-2.5 text-sm': size === 'md',
        'px-6 py-3.5 text-base': size === 'lg'
      }
    ]"
  >
    <svg v-if="loading" aria-hidden="true" class="animate-spin h-4 w-4 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
    <slot />
  </button>
</template>

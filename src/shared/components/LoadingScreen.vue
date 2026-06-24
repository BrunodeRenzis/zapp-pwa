<script setup lang="ts">
withDefaults(defineProps<{
  /** Mostrar el texto "Zapp app" debajo del logo */
  label?: boolean
}>(), { label: false })
</script>

<template>
  <div class="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-crema">
    <div class="relative flex items-center justify-center w-32 h-32">
      <!-- Anillo de fondo tenue -->
      <svg class="absolute inset-0 w-full h-full" viewBox="0 0 100 100" fill="none">
        <circle cx="50" cy="50" r="44" stroke="currentColor" stroke-width="4"
          class="text-azul-medio/15" />
      </svg>

      <!-- Arco azul girando -->
      <svg class="absolute inset-0 w-full h-full animate-spin" style="animation-duration: 1.1s" viewBox="0 0 100 100" fill="none">
        <circle cx="50" cy="50" r="44" stroke="currentColor" stroke-width="4" stroke-linecap="round"
          class="text-azul-acero" stroke-dasharray="70 210" />
      </svg>

      <!-- Logo Z -->
      <svg width="52" height="54" viewBox="0 0 741 762" fill="none" xmlns="http://www.w3.org/2000/svg" class="relative">
        <path d="M145.673 107.326L108.85 147.197C98.3008 158.62 80.7723 160.09 68.4684 150.583L25.921 117.708C11.9885 106.942 10.2788 86.5494 22.2244 73.6147L81.3009 9.64624C86.9799 3.49702 94.9697 0 103.34 0H579.75C590.831 0 601.009 6.10769 606.222 15.8851L649.835 97.6794L679.474 153.267C684.178 162.089 684.178 172.674 679.474 181.496L475.624 563.812C471.816 570.954 465.284 576.254 457.511 578.509L424.051 588.217C410.426 592.17 395.894 586.039 389.219 573.52L371.933 541.101C367.23 532.279 367.23 521.693 371.933 512.871L518.983 237.084L548.622 181.496C553.326 172.674 553.326 162.089 548.622 153.267L527.453 113.564C522.24 103.787 512.061 97.6794 500.981 97.6794H167.712C159.341 97.6794 151.352 101.176 145.673 107.326Z" fill="#FEBD00"/>
        <path d="M595.327 654.674L632.15 614.803C642.699 603.38 660.228 601.91 672.532 611.417L715.079 644.292C729.012 655.058 730.721 675.451 718.776 688.385L659.699 752.354C654.02 758.503 646.03 762 637.66 762H161.25C150.169 762 139.991 755.892 134.778 746.115L91.165 664.321L61.526 608.733C56.8221 599.911 56.8221 589.326 61.526 580.504L265.376 198.188C269.184 191.046 275.716 185.746 283.489 183.491L316.949 173.783C330.574 169.83 345.106 175.961 351.781 188.48L369.067 220.899C373.77 229.721 373.77 240.307 369.067 249.129L222.017 524.916L192.378 580.504C187.674 589.326 187.674 599.911 192.378 608.733L213.547 648.436C218.76 658.213 228.939 664.321 240.019 664.321H573.288C581.659 664.321 589.648 660.824 595.327 654.674Z" fill="#1E2A35"/>
      </svg>
    </div>

    <p v-if="label" class="mt-6 text-base font-bold text-dark tracking-tight">
      Zapp
    </p>
  </div>
</template>

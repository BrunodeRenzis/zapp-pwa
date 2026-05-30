<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import AppToast from '@/shared/components/AppToast.vue'
import PremiumGateModal from '@/shared/components/PremiumGateModal.vue'

const route = useRoute()
const auth = useAuthStore()

const navItems = [
  { name: 'professional-feed', to: '/professional/feed', icon: '🔍', label: 'Buscar' },
  { name: 'professional-quotes', to: '/professional/quotes', icon: '📋', label: 'Presupuestos' },
  { name: 'professional-objectives', to: '/professional/objectives', icon: '🎯', label: 'Objetivos' },
  { name: 'professional-chat', to: '/professional/chat', icon: '💬', label: 'Chat' },
  { name: 'professional-profile', to: '/professional/profile', icon: '👤', label: 'Perfil' }
]

const activeNav = computed(() => {
  const name = String(route.name ?? '')
  if (name.includes('chat')) return 'professional-chat'
  if (name.includes('profile')) return 'professional-profile'
  if (name.includes('objective')) return 'professional-objectives'
  if (name.includes('quote')) return 'professional-quotes'
  return 'professional-feed'
})
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <!-- Top bar -->
    <header class="sticky top-0 z-30 bg-azul-acero text-white px-4 py-3 flex items-center justify-between shadow-md shrink-0">
      <div class="flex items-center gap-2">
        <svg width="26" height="27" viewBox="0 0 741 762" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M145.673 107.326L108.85 147.197C98.3008 158.62 80.7723 160.09 68.4684 150.583L25.921 117.708C11.9885 106.942 10.2788 86.5494 22.2244 73.6147L81.3009 9.64624C86.9799 3.49702 94.9697 0 103.34 0H579.75C590.831 0 601.009 6.10769 606.222 15.8851L649.835 97.6794L679.474 153.267C684.178 162.089 684.178 172.674 679.474 181.496L475.624 563.812C471.816 570.954 465.284 576.254 457.511 578.509L424.051 588.217C410.426 592.17 395.894 586.039 389.219 573.52L371.933 541.101C367.23 532.279 367.23 521.693 371.933 512.871L518.983 237.084L548.622 181.496C553.326 172.674 553.326 162.089 548.622 153.267L527.453 113.564C522.24 103.787 512.061 97.6794 500.981 97.6794H167.712C159.341 97.6794 151.352 101.176 145.673 107.326Z" fill="#FEBD00"/>
          <path d="M595.327 654.674L632.15 614.803C642.699 603.38 660.228 601.91 672.532 611.417L715.079 644.292C729.012 655.058 730.721 675.451 718.776 688.385L659.699 752.354C654.02 758.503 646.03 762 637.66 762H161.25C150.169 762 139.991 755.892 134.778 746.115L91.165 664.321L61.526 608.733C56.8221 599.911 56.8221 589.326 61.526 580.504L265.376 198.188C269.184 191.046 275.716 185.746 283.489 183.491L316.949 173.783C330.574 169.83 345.106 175.961 351.781 188.48L369.067 220.899C373.77 229.721 373.77 240.307 369.067 249.129L222.017 524.916L192.378 580.504C187.674 589.326 187.674 599.911 192.378 608.733L213.547 648.436C218.76 658.213 228.939 664.321 240.019 664.321H573.288C581.659 664.321 589.648 660.824 595.327 654.674Z" fill="white"/>
        </svg>
        <span class="text-lg font-bold tracking-tight">app</span>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-xs bg-amarillo/20 text-amarillo px-2 py-0.5 rounded-full font-medium">Profesional</span>
        <RouterLink to="/professional/profile">
          <div class="w-8 h-8 rounded-full bg-terracota/30 flex items-center justify-center text-sm font-bold text-terracota">
            {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
          </div>
        </RouterLink>
      </div>
    </header>

    <!-- Scrollable content -->
    <main class="flex-1 overflow-y-auto pb-20">
      <RouterView />
    </main>

    <!-- Bottom navigation -->
    <nav class="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-azul-gris/15 pb-safe">
      <div class="flex">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          class="flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors"
          :class="activeNav === item.name ? 'text-terracota' : 'text-azul-gris/60 hover:text-azul-gris'"
        >
          <span class="text-xl leading-none">{{ item.icon }}</span>
          <span class="text-[10px] font-medium">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <AppToast />
    <PremiumGateModal />
  </div>
</template>

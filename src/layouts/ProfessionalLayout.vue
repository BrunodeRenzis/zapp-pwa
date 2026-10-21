<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppBottomNav from '@/shared/components/AppBottomNav.vue'
import { useUnreadMessages } from '@/modules/chat/composables/useUnreadMessages'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { useActiveSection } from '@/shared/composables/useActiveSection'

const auth = useAuthStore()

// Perfil y suscripción al día en toda la app (Premium que se activa o vence,
// calificación nueva) sin recargar
useLiveRefresh(
  () => [
    { table: 'profiles', filter: `id=eq.${auth.user?.id}` },
    { table: 'user_subscriptions', filter: `user_id=eq.${auth.user?.id}` }
  ],
  () => Promise.all([auth.fetchProfile(), auth.fetchPlan()])
)
const toast = useToast()

function notifsSoon() {
  toast.info('🔔 Las notificaciones van a estar disponibles próximamente.')
}

const baseNavItems = [
  {
    name: 'professional-feed',
    to: '/professional/feed',
    label: 'Inicio',
    path: 'M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z'
  },
  {
    name: 'professional-quotes',
    to: '/professional/quotes',
    label: 'Presupuestos',
    path: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M9 3h6a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z'
  },
  {
    name: 'professional-chat',
    to: '/professional/chat',
    label: 'Chat',
    path: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z'
  },
  {
    name: 'professional-profile',
    to: '/professional/profile',
    label: 'Perfil',
    path: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'
  }
]

// Mensajes sin leer en la pestaña Chat, en vivo (tiempo real sobre messages)
const { unreadCount, refreshUnread } = useUnreadMessages()
onMounted(() => refreshUnread(auth.user?.id))
useLiveRefresh([{ table: 'messages' }], () => refreshUnread(auth.user?.id))

const navItems = computed(() =>
  baseNavItems.map(item => item.name === 'professional-chat' ? { ...item, badge: unreadCount.value } : item)
)

// Pestaña marcada: la de la pantalla principal o, en las internas (detalle de un
// trabajo, ganancias, planes…), la sección desde la que se llegó. Si se entra
// directo por un link, se deduce por el tipo de pantalla.
const activeNav = useActiveSection(
  'professional',
  name => (baseNavItems.some(item => item.name === name) ? name : null),
  r => {
    const name = String(r.name ?? '')
    if (['plans', 'checkout', 'referrals', 'earnings', 'objectives', 'public', 'portfolio'].some(k => name.includes(k))) return 'professional-profile'
    if (['job', 'review', 'report'].some(k => name.includes(k))) return 'professional-quotes'
    return 'professional-feed'
  }
)
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <!-- Top bar -->
    <header class="sticky top-0 z-30 bg-azul-acero text-white px-4 py-3.5 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2.5">
        <span class="w-10 h-10 flex items-center justify-center shrink-0">
          <svg width="38" height="38" viewBox="0 0 741 762" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Zapp">
            <path d="M145.673 107.326L108.85 147.197C98.3008 158.62 80.7723 160.09 68.4684 150.583L25.921 117.708C11.9885 106.942 10.2788 86.5494 22.2244 73.6147L81.3009 9.64624C86.9799 3.49702 94.9697 0 103.34 0H579.75C590.831 0 601.009 6.10769 606.222 15.8851L649.835 97.6794L679.474 153.267C684.178 162.089 684.178 172.674 679.474 181.496L475.624 563.812C471.816 570.954 465.284 576.254 457.511 578.509L424.051 588.217C410.426 592.17 395.894 586.039 389.219 573.52L371.933 541.101C367.23 532.279 367.23 521.693 371.933 512.871L518.983 237.084L548.622 181.496C553.326 172.674 553.326 162.089 548.622 153.267L527.453 113.564C522.24 103.787 512.061 97.6794 500.981 97.6794H167.712C159.341 97.6794 151.352 101.176 145.673 107.326Z" fill="#FEBD00"/>
            <path d="M595.327 654.674L632.15 614.803C642.699 603.38 660.228 601.91 672.532 611.417L715.079 644.292C729.012 655.058 730.721 675.451 718.776 688.385L659.699 752.354C654.02 758.503 646.03 762 637.66 762H161.25C150.169 762 139.991 755.892 134.778 746.115L91.165 664.321L61.526 608.733C56.8221 599.911 56.8221 589.326 61.526 580.504L265.376 198.188C269.184 191.046 275.716 185.746 283.489 183.491L316.949 173.783C330.574 169.83 345.106 175.961 351.781 188.48L369.067 220.899C373.77 229.721 373.77 240.307 369.067 249.129L222.017 524.916L192.378 580.504C187.674 589.326 187.674 599.911 192.378 608.733L213.547 648.436C218.76 658.213 228.939 664.321 240.019 664.321H573.288C581.659 664.321 589.648 660.824 595.327 654.674Z" fill="white"/>
          </svg>
        </span>
      </div>

      <div class="flex items-center gap-2.5">
        <PremiumBadge v-if="auth.isPremium" sr-text="Tenés Premium" />
        <span v-else class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">Gratis</span>
        <button class="relative active:scale-90 transition-transform" aria-label="Notificaciones" @click="notifsSoon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amarillo ring-2 ring-azul-acero" />
        </button>
        <RouterLink to="/professional/profile">
          <!-- Foto de perfil (o la inicial si no cargó una) -->
          <div class="w-8 h-8 rounded-full bg-terracota flex items-center justify-center text-sm font-bold text-white overflow-hidden">
            <img v-if="auth.profile?.avatar_url" :src="auth.profile.avatar_url" class="w-full h-full object-cover" alt="" />
            <template v-else>{{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
          </div>
        </RouterLink>
      </div>
    </header>

    <!-- Scrollable content -->
    <main class="relative flex-1 min-h-0 overflow-y-auto">
      <RouterView />
    </main>

    <!-- Bottom navigation -->
    <AppBottomNav :items="navItems" :active="activeNav" />

  </div>
</template>

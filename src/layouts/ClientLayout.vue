<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppBottomNav from '@/shared/components/AppBottomNav.vue'
import InstallAppBanner from '@/shared/components/InstallAppBanner.vue'
import { useChatNotifications } from '@/modules/chat/composables/useChatNotifications'
import ChatNotificationsBell from '@/modules/chat/components/ChatNotificationsBell.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { useBlockedAccount } from '@/modules/auth/composables/useBlockedAccount'
import { useActiveSection } from '@/shared/composables/useActiveSection'

const auth = useAuthStore()
// Si el backoffice bloquea la cuenta, la saca en el momento
useBlockedAccount()

// Perfil y suscripción al día en toda la app (Premium que se activa o vence,
// calificación nueva) sin recargar
useLiveRefresh(
  () => [
    { table: 'profiles', filter: `id=eq.${auth.user?.id}` },
    { table: 'user_subscriptions', filter: `user_id=eq.${auth.user?.id}` }
  ],
  () => Promise.all([auth.fetchProfile(), auth.fetchPlan()])
)

const baseNavItems = [
  {
    name: 'client-jobs',
    to: '/client/jobs',
    label: 'Solicitudes',
    path: 'M3 5h18M3 12h18M3 19h18'
  },
  {
    name: 'client-in-progress',
    to: '/client/in-progress',
    label: 'En curso',
    path: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M12 6v6l4 2'
  },
  {
    name: 'client-search',
    to: '/client/search',
    label: 'Buscar',
    path: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35'
  },
  {
    name: 'client-chat',
    to: '/client/chat',
    label: 'Chat',
    path: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z'
  },
  {
    name: 'client-profile',
    to: '/client/profile',
    label: 'Perfil',
    path: 'M17 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0z M20 21a8 8 0 0 0-16 0'
  }
]

// Pestaña Chat: cuántas conversaciones tienen mensajes nuevos (el mismo número
// que la campana; la campana es la que las mantiene al día en tiempo real)
const { count: chatNotifications } = useChatNotifications()

const navItems = computed(() =>
  baseNavItems.map(item => item.name === 'client-chat' ? { ...item, badge: chatNotifications.value } : item)
)

// Pestaña marcada: la de la pantalla principal o, en las internas (detalle de un
// trabajo, planes, perfil de un profesional…), la sección desde la que se llegó.
// Si se entra directo por un link, se deduce por el tipo de pantalla.
const activeNav = useActiveSection(
  'client',
  name => (baseNavItems.some(item => item.name === name) ? name : null),
  r => {
    const name = String(r.name ?? '')
    if (['plans', 'checkout', 'referrals'].some(k => name.includes(k))) return 'client-profile'
    if (name.includes('professional-public') || name.includes('portfolio')) return 'client-search'
    if (['payment', 'confirm'].some(k => name.includes(k))) return 'client-in-progress'
    return 'client-jobs'
  }
)
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <!-- Top bar -->
    <header class="sticky top-0 z-30 bg-azul-acero text-white px-4 py-3.5 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2.5">
        <span class="w-10 h-10 flex items-center justify-center shrink-0">
          <svg width="33" height="38" viewBox="0 0 1393 1609" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Zapp">
            <path d="M288.049 202.346L182.698 323.045C176.309 330.364 165.266 331.293 157.744 325.144L14.3928 207.949C6.5201 201.513 5.53798 189.838 12.2248 182.177L165.858 6.16347C169.276 2.24725 174.22 0 179.418 0H1123.58C1130.38 0 1136.59 3.82927 1139.65 9.89955L1233.53 196.183L1299.99 328.074C1302.56 333.169 1302.56 339.18 1299.99 344.275L894.987 1147.96C892.78 1152.34 888.883 1155.63 884.195 1157.07L775.084 1190.56C766.697 1193.14 757.676 1189.29 753.728 1181.45L695.807 1066.52C693.239 1061.42 693.239 1055.41 695.807 1050.32L985.143 476.167L1051.61 344.275C1054.18 339.18 1054.18 333.169 1051.61 328.074L990.132 206.082C987.073 200.012 980.855 196.183 974.058 196.183H301.61C296.412 196.183 291.467 198.43 288.049 202.346Z" fill="#FEBD00"/>
            <path d="M1095.99 1394.08L1199.29 1274.38C1208.18 1264.08 1223.66 1262.78 1234.15 1271.44L1373.27 1386.47C1384.07 1395.4 1385.42 1411.46 1376.26 1422.07L1222.76 1599.93C1218.01 1605.44 1211.1 1608.6 1203.84 1608.6H231.183C221.701 1608.6 213.035 1603.24 208.807 1594.75L113.135 1402.74L45.4961 1266.99C41.9977 1259.97 41.9977 1251.72 45.4961 1244.7L463.199 406.391C466.242 400.285 471.647 395.687 478.162 393.664L583.539 360.947C595.246 357.313 607.861 362.702 613.328 373.674L669.711 486.832C673.21 493.853 673.21 502.109 669.711 509.131L370.84 1108.95L303.201 1244.7C299.702 1251.72 299.702 1259.97 303.201 1266.99L363.938 1388.89C368.167 1397.38 376.833 1402.74 386.314 1402.74H1077.06C1084.33 1402.74 1091.24 1399.58 1095.99 1394.08Z" fill="black"/>
          </svg>
        </span>
      </div>

      <div class="flex items-center gap-2.5">
        <PremiumBadge v-if="auth.isPremium" sr-text="Tenés Premium" />
        <span v-else class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">Gratis</span>
        <ChatNotificationsBell base="/client" />
        <RouterLink to="/client/profile">
          <!-- Foto de perfil (o la inicial si no cargó una) -->
          <div class="w-8 h-8 rounded-full bg-terracota flex items-center justify-center text-sm font-bold text-white overflow-hidden">
            <img v-if="auth.profile?.avatar_url" :src="auth.profile.avatar_url" class="w-full h-full object-cover" alt="" />
            <template v-else>{{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
          </div>
        </RouterLink>
      </div>
    </header>

    <InstallAppBanner />

    <!-- Scrollable content -->
    <main class="relative flex-1 min-h-0 overflow-y-auto">
      <RouterView />
    </main>

    <!-- Bottom navigation -->
    <AppBottomNav :items="navItems" :active="activeNav" />

  </div>
</template>

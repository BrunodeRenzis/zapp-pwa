<script setup lang="ts">
import logo from '@/assets/logo.svg'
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
useBlockedAccount()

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
    icon: 'menu' as const
  },
  {
    name: 'client-in-progress',
    to: '/client/in-progress',
    label: 'En curso',
    icon: 'clock' as const
  },
  {
    name: 'client-search',
    to: '/client/search',
    label: 'Buscar',
    icon: 'search' as const
  },
  {
    name: 'client-chat',
    to: '/client/chat',
    label: 'Chat',
    icon: 'message' as const
  },
  {
    name: 'client-profile',
    to: '/client/profile',
    label: 'Perfil',
    icon: 'user' as const
  }
]

const { count: chatNotifications } = useChatNotifications()

const navItems = computed(() =>
  baseNavItems.map(item => item.name === 'client-chat' ? { ...item, badge: chatNotifications.value } : item)
)

const activeNav = useActiveSection(
  'client',
  name => (baseNavItems.some(item => item.name === name) ? name : null),
  r => {
    const name = String(r.name ?? '')
    if (['plans', 'checkout', 'referrals', 'my-reports'].some(k => name.includes(k))) return 'client-profile'
    if (name.includes('professional-public') || name.includes('portfolio')) return 'client-search'
    if (['payment', 'confirm'].some(k => name.includes(k))) return 'client-in-progress'
    return 'client-jobs'
  }
)
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <header class="sticky top-0 z-30 bg-azul-acero text-white px-4 py-3.5 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2.5">
        <span class="w-10 h-10 flex items-center justify-center shrink-0">
          <img :src="logo" width="33" height="38" alt="Zapp" />
        </span>
      </div>

      <div class="flex items-center gap-2.5">
        <PremiumBadge v-if="auth.isPremium" sr-text="Tenés Premium" />
        <span v-else class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">Gratis</span>
        <ChatNotificationsBell base="/client" />
        <RouterLink to="/client/profile">
          <div class="w-8 h-8 rounded-full bg-terracota flex items-center justify-center text-sm font-bold text-white overflow-hidden">
            <img v-if="auth.profile?.avatar_url" :src="auth.profile.avatar_url" class="w-full h-full object-cover" alt="" />
            <template v-else>{{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
          </div>
        </RouterLink>
      </div>
    </header>

    <InstallAppBanner />

    <main class="relative flex-1 min-h-0 overflow-y-auto">
      <RouterView />
    </main>

    <AppBottomNav :items="navItems" :active="activeNav" />

  </div>
</template>

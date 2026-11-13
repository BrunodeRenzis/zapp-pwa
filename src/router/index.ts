import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
// Import normal (no dinámico): el store ya lo cargan los layouts y otras pantallas, así que
// importarlo "a demanda" no lo separaba y Vite avisaba INEFFECTIVE_DYNAMIC_IMPORT al compilar
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { safeRedirect } from '@/shared/utils/navigation'
import authRoutes from '@/modules/auth/routes'
import jobRoutes from '@/modules/jobs/routes'
import chatRoutes from '@/modules/chat/routes'
import profileRoutes from '@/modules/profiles/routes'
import quoteRoutes from '@/modules/quotes/routes'
import planRoutes from '@/modules/plans/routes'
import earningsRoutes from '@/modules/earnings/routes'
import referralRoutes from '@/modules/referrals/routes'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    role?: 'client' | 'professional'
    guestOnly?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: () => '/auth/login'
    },
    ...authRoutes,
    ...jobRoutes,
    ...chatRoutes,
    ...profileRoutes,
    ...quoteRoutes,
    ...planRoutes,
    ...earningsRoutes,
    ...referralRoutes,
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ],
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  }
})

router.beforeEach(async (to: RouteLocationNormalized) => {
  const auth = useAuthStore()

  if (!auth.initialized) {
    await auth.init()
  }

  // Con sesión iniciada, el ingreso y el registro llevan a donde iba (?redirect=) o al inicio
  if (to.meta.guestOnly && auth.isAuthenticated) {
    return safeRedirect(to.query.redirect) ?? auth.dashboardRoute
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.role && auth.isAuthenticated && auth.profile && auth.profile.role !== to.meta.role) {
    return auth.dashboardRoute
  }
})

export default router

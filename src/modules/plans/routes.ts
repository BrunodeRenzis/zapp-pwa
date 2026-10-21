import type { RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'

const CheckoutResultView = () => import('@/modules/plans/views/CheckoutResultView.vue')

// Resultado del pago de Premium, dentro del layout del rol (con barra de abajo)
const checkoutChild: RouteRecordRaw = {
  path: 'checkout/:outcome(success|pending|failure)',
  component: CheckoutResultView,
  props: route => ({ outcome: route.params.outcome })
}

const planRoutes: RouteRecordRaw[] = [
  {
    path: '/client/plans',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'client-plans',
        component: () => import('@/modules/plans/views/PlansView.vue')
      },
      { ...checkoutChild, name: 'client-checkout-result' }
    ]
  },
  {
    path: '/professional/plans',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-plans',
        component: () => import('@/modules/plans/views/PlansView.vue')
      },
      { ...checkoutChild, name: 'professional-checkout-result' }
    ]
  },

  // ── Retorno de MercadoPago (back_urls) — es la misma dirección para los dos
  // roles (la arma la Edge Function create-preference). Se redirige al
  // resultado dentro del layout que corresponde, conservando los datos que
  // agrega MercadoPago en la URL. beforeEnter corre después del guard global,
  // que ya cargó la sesión, así que el rol se conoce.
  {
    path: '/plans/checkout/:outcome(success|pending|failure)',
    name: 'checkout-return',
    component: CheckoutResultView,
    meta: { requiresAuth: true },
    beforeEnter: to => {
      const base = useAuthStore().isProfessional ? '/professional' : '/client'
      return { path: `${base}/plans/checkout/${to.params.outcome}`, query: to.query, hash: to.hash, replace: true }
    }
  }
]

export default planRoutes

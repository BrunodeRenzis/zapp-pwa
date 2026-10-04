import type { RouteRecordRaw } from 'vue-router'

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
      }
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
      }
    ]
  },

  // ── Retorno de MercadoPago (back_urls) — sirven para cliente y profesional ──
  {
    path: '/plans/checkout/success',
    name: 'checkout-success',
    component: () => import('@/modules/plans/views/CheckoutResultView.vue'),
    props: { outcome: 'success' },
    meta: { requiresAuth: true }
  },
  {
    path: '/plans/checkout/pending',
    name: 'checkout-pending',
    component: () => import('@/modules/plans/views/CheckoutResultView.vue'),
    props: { outcome: 'pending' },
    meta: { requiresAuth: true }
  },
  {
    path: '/plans/checkout/failure',
    name: 'checkout-failure',
    component: () => import('@/modules/plans/views/CheckoutResultView.vue'),
    props: { outcome: 'failure' },
    meta: { requiresAuth: true }
  }
]

export default planRoutes

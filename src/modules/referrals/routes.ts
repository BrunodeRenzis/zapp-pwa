import type { RouteRecordRaw } from 'vue-router'

// "Invitá y ganá": la misma pantalla para cliente y profesional (cada uno con su layout)
const referralRoutes: RouteRecordRaw[] = [
  {
    path: '/client/referrals',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'client-referrals',
        component: () => import('@/modules/referrals/views/ReferralsView.vue')
      }
    ]
  },
  {
    path: '/professional/referrals',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-referrals',
        component: () => import('@/modules/referrals/views/ReferralsView.vue')
      }
    ]
  }
]

export default referralRoutes

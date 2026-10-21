import type { RouteRecordRaw } from 'vue-router'

const earningsRoutes: RouteRecordRaw[] = [
  {
    path: '/professional/earnings',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-earnings',
        component: () => import('@/modules/earnings/views/EarningsView.vue')
      }
    ]
  }
]

export default earningsRoutes

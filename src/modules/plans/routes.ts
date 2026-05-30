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
  }
]

export default planRoutes

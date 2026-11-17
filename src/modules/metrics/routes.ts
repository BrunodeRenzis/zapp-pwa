import type { RouteRecordRaw } from 'vue-router'

const metricsRoutes: RouteRecordRaw[] = [
  {
    path: '/professional/metrics',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-metrics',
        component: () => import('@/modules/metrics/views/MetricsView.vue')
      }
    ]
  }
]

export default metricsRoutes

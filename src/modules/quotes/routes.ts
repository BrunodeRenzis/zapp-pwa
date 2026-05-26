import type { RouteRecordRaw } from 'vue-router'

const quoteRoutes: RouteRecordRaw[] = [
  {
    path: '/professional/quotes',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-quotes',
        component: () => import('@/modules/quotes/views/ProfessionalQuotesView.vue')
      }
    ]
  }
]

export default quoteRoutes

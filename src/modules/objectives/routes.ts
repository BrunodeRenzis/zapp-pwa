import type { RouteRecordRaw } from 'vue-router'

const objectiveRoutes: RouteRecordRaw[] = [
  {
    path: '/professional/objectives',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-objectives',
        component: () => import('@/modules/objectives/views/ObjectivesView.vue')
      }
    ]
  }
]

export default objectiveRoutes

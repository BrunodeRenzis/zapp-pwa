import type { RouteRecordRaw } from 'vue-router'

const profileRoutes: RouteRecordRaw[] = [
  {
    path: '/client/profile',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'client-profile',
        component: () => import('@/modules/profiles/views/ClientProfileView.vue')
      }
    ]
  },
  {
    path: '/professional/profile',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-profile',
        component: () => import('@/modules/profiles/views/ProfessionalProfileView.vue')
      }
    ]
  }
]

export default profileRoutes

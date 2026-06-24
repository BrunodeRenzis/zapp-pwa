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
    path: '/client/search',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'client-search',
        component: () => import('@/modules/profiles/views/SearchView.vue')
      }
    ]
  },
  {
    path: '/client/professionals/:id',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'professional-public-profile',
        component: () => import('@/modules/profiles/views/ProfessionalPublicProfileView.vue'),
        props: (route) => ({ id: route.params.id })
      },
      {
        path: 'portfolio/:itemId',
        name: 'portfolio-item-detail',
        component: () => import('@/modules/profiles/views/PortfolioItemDetailView.vue'),
        props: (route) => ({ id: route.params.id, itemId: route.params.itemId })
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
  },
  {
    path: '/professional/professionals/:id',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-public-profile-pro',
        component: () => import('@/modules/profiles/views/ProfessionalPublicProfileView.vue'),
        props: (route) => ({ id: route.params.id })
      },
      {
        path: 'portfolio/:itemId',
        name: 'portfolio-item-detail-pro',
        component: () => import('@/modules/profiles/views/PortfolioItemDetailView.vue'),
        props: (route) => ({ id: route.params.id, itemId: route.params.itemId })
      }
    ]
  }
]

export default profileRoutes

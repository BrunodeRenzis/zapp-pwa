import type { RouteRecordRaw } from 'vue-router'

const jobRoutes: RouteRecordRaw[] = [
  {
    path: '/client',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: 'jobs',
        name: 'client-jobs',
        component: () => import('@/modules/jobs/views/client/ClientJobsView.vue')
      },
      {
        path: 'jobs/create',
        name: 'client-job-create',
        component: () => import('@/modules/jobs/views/client/CreateJobView.vue')
      },
      {
        path: 'jobs/:id',
        name: 'client-job-detail',
        component: () => import('@/modules/jobs/views/client/ClientJobDetailView.vue'),
        props: true
      }
    ]
  },
  {
    path: '/professional',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: 'feed',
        name: 'professional-feed',
        component: () => import('@/modules/jobs/views/professional/ProfessionalFeedView.vue')
      },
      {
        path: 'jobs/:id',
        name: 'professional-job-detail',
        component: () => import('@/modules/jobs/views/professional/ProfessionalJobDetailView.vue'),
        props: true
      }
    ]
  }
]

export default jobRoutes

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
        path: 'in-progress',
        name: 'client-in-progress',
        component: () => import('@/modules/jobs/views/client/ClientInProgressView.vue')
      },
      {
        path: 'jobs/:id',
        name: 'client-job-detail',
        component: () => import('@/modules/jobs/views/client/ClientJobDetailView.vue'),
        props: true
      }
    ]
  },
  // Pantallas full-screen (sin bottom nav)
  {
    path: '/client/jobs/create',
    name: 'client-job-create',
    component: () => import('@/modules/jobs/views/client/CreateJobView.vue'),
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/published/:id',
    name: 'client-job-published',
    component: () => import('@/modules/jobs/views/client/JobPublishedView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/cancelled',
    name: 'client-job-cancelled',
    component: () => import('@/modules/jobs/views/client/JobCancelledView.vue'),
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/report-sent',
    name: 'client-report-sent',
    component: () => import('@/modules/jobs/views/client/ReportSentView.vue'),
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/professionals/:id/request',
    name: 'client-direct-request',
    component: () => import('@/modules/jobs/views/client/DirectRequestView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/:id/confirm/:quoteId',
    name: 'client-confirm-budget',
    component: () => import('@/modules/jobs/views/client/ConfirmBudgetView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/:id/pay/:quoteId',
    name: 'client-payment-method',
    component: () => import('@/modules/jobs/views/client/PaymentMethodView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'client' }
  },
  // Retorno de MercadoPago (back_urls del pago de un trabajo)
  {
    path: '/client/jobs/:id/paid/:quoteId',
    name: 'client-payment-approved',
    component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/:id/payment-pending/:quoteId',
    name: 'client-payment-pending',
    component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
    props: route => ({ id: route.params.id, quoteId: route.params.quoteId, outcome: 'pending' }),
    meta: { requiresAuth: true, role: 'client' }
  },
  {
    path: '/client/jobs/:id/payment-failed/:quoteId',
    name: 'client-payment-failed',
    component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
    props: route => ({ id: route.params.id, quoteId: route.params.quoteId, outcome: 'failure' }),
    meta: { requiresAuth: true, role: 'client' }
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
  },
  // Pantallas full-screen del profesional (sin bottom nav)
  {
    path: '/professional/jobs/:id/finish',
    name: 'professional-job-finish',
    component: () => import('@/modules/jobs/views/professional/FinishJobView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'professional' }
  },
  {
    path: '/professional/jobs/:id/rate-client',
    name: 'professional-rate-client',
    component: () => import('@/modules/jobs/views/professional/RateClientView.vue'),
    props: true,
    meta: { requiresAuth: true, role: 'professional' }
  },
  {
    path: '/professional/review-sent',
    name: 'professional-review-sent',
    component: () => import('@/modules/jobs/views/professional/ProReviewSentView.vue'),
    meta: { requiresAuth: true, role: 'professional' }
  },
  {
    path: '/professional/jobs-cancelled',
    name: 'professional-job-cancelled',
    component: () => import('@/modules/jobs/views/professional/ProJobCancelledView.vue'),
    meta: { requiresAuth: true, role: 'professional' }
  },
  {
    path: '/professional/report-sent',
    name: 'professional-report-sent',
    component: () => import('@/modules/jobs/views/professional/ProReportSentView.vue'),
    meta: { requiresAuth: true, role: 'professional' }
  }
]

export default jobRoutes

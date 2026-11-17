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
      },
      {
        path: 'jobs/create',
        name: 'client-job-create',
        component: () => import('@/modules/jobs/views/client/CreateJobView.vue')
      },
      {
        path: 'jobs/published/:id',
        name: 'client-job-published',
        component: () => import('@/modules/jobs/views/client/JobPublishedView.vue'),
        props: true
      },
      {
        path: 'jobs/cancelled',
        name: 'client-job-cancelled',
        component: () => import('@/modules/jobs/views/client/JobCancelledView.vue')
      },
      {
        path: 'report-sent',
        name: 'client-report-sent',
        component: () => import('@/modules/jobs/views/client/ReportSentView.vue')
      },
      {
        path: 'reports',
        name: 'client-my-reports',
        component: () => import('@/modules/jobs/views/MyReportsView.vue')
      },
      {
        path: 'professionals/:id/request',
        name: 'client-direct-request',
        component: () => import('@/modules/jobs/views/client/DirectRequestView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/confirm/:quoteId',
        name: 'client-confirm-budget',
        component: () => import('@/modules/jobs/views/client/ConfirmBudgetView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/pay/:quoteId',
        name: 'client-payment-method',
        component: () => import('@/modules/jobs/views/client/PaymentMethodView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/paid/:quoteId',
        name: 'client-payment-approved',
        component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/receipt',
        name: 'client-job-receipt',
        component: () => import('@/modules/jobs/views/ReceiptView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/payment-pending/:quoteId',
        name: 'client-payment-pending',
        component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
        props: route => ({ id: route.params.id, quoteId: route.params.quoteId, outcome: 'pending' })
      },
      {
        path: 'jobs/:id/payment-failed/:quoteId',
        name: 'client-payment-failed',
        component: () => import('@/modules/jobs/views/client/PaymentApprovedView.vue'),
        props: route => ({ id: route.params.id, quoteId: route.params.quoteId, outcome: 'failure' })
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
      },
      {
        path: 'jobs/:id/finish',
        name: 'professional-job-finish',
        component: () => import('@/modules/jobs/views/professional/FinishJobView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/receipt',
        name: 'professional-job-receipt',
        component: () => import('@/modules/jobs/views/ReceiptView.vue'),
        props: true
      },
      {
        path: 'jobs/:id/rate-client',
        name: 'professional-rate-client',
        component: () => import('@/modules/jobs/views/professional/RateClientView.vue'),
        props: true
      },
      {
        path: 'review-sent',
        name: 'professional-review-sent',
        component: () => import('@/modules/jobs/views/professional/ProReviewSentView.vue')
      },
      {
        path: 'jobs-cancelled',
        name: 'professional-job-cancelled',
        component: () => import('@/modules/jobs/views/professional/ProJobCancelledView.vue')
      },
      {
        path: 'report-sent',
        name: 'professional-report-sent',
        component: () => import('@/modules/jobs/views/professional/ProReportSentView.vue')
      },
      {
        path: 'reports',
        name: 'professional-my-reports',
        component: () => import('@/modules/jobs/views/MyReportsView.vue')
      }
    ]
  }
]

export default jobRoutes

import type { RouteRecordRaw } from 'vue-router'

const chatRoutes: RouteRecordRaw[] = [
  {
    path: '/client/chat',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: '',
        name: 'client-chat',
        component: () => import('@/modules/chat/views/ChatView.vue')
      },
      {
        path: ':conversationId',
        name: 'client-chat-detail',
        component: () => import('@/modules/chat/views/ChatView.vue'),
        props: true
      }
    ]
  },
  {
    path: '/professional/chat',
    component: () => import('@/layouts/ProfessionalLayout.vue'),
    meta: { requiresAuth: true, role: 'professional' },
    children: [
      {
        path: '',
        name: 'professional-chat',
        component: () => import('@/modules/chat/views/ChatView.vue')
      },
      {
        path: ':conversationId',
        name: 'professional-chat-detail',
        component: () => import('@/modules/chat/views/ChatView.vue'),
        props: true
      }
    ]
  }
]

export default chatRoutes

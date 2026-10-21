import type { RouteRecordRaw } from 'vue-router'

// Una sola ruta por rol con la conversación opcional: /chat (lista) y
// /chat/:conversationId (abierta) usan la misma vista, que no se vuelve a montar
const chatRoutes: RouteRecordRaw[] = [
  {
    path: '/client/chat',
    component: () => import('@/layouts/ClientLayout.vue'),
    meta: { requiresAuth: true, role: 'client' },
    children: [
      {
        path: ':conversationId?',
        name: 'client-chat',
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
        path: ':conversationId?',
        name: 'professional-chat',
        component: () => import('@/modules/chat/views/ChatView.vue'),
        props: true
      }
    ]
  }
]

export default chatRoutes

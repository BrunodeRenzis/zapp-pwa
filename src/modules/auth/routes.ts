import type { RouteRecordRaw } from 'vue-router'

const authRoutes: RouteRecordRaw[] = [
  {
    path: '/auth',
    component: () => import('@/layouts/AuthLayout.vue'),
    meta: { guestOnly: true },
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/modules/auth/views/LoginView.vue')
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/modules/auth/views/RegisterView.vue')
      },
      {
        path: 'reset-password',
        name: 'reset-password',
        component: () => import('@/modules/auth/views/ResetPasswordView.vue')
      }
    ]
  },
  // Pantalla de éxito full-screen (sin layout, accesible aunque haya sesión)
  {
    path: '/auth/success',
    name: 'register-success',
    component: () => import('@/modules/auth/views/RegisterSuccessView.vue')
  }
]

export default authRoutes

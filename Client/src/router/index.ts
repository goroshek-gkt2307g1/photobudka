import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
    { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue') },

    // ТОЛЬКО ДЛЯ ЗАКАЗЧИКОВ
    { path: '/dashboard', name: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { requiresAuth: true, role: 'customer' } },
    { path: '/settings', name: 'settings', component: () => import('@/views/CustomerSettingsView.vue'), meta: { requiresAuth: true, role: 'customer' } },

    // ДЛЯ ВСЕХ АВТОРИЗОВАННЫХ (Просмотр профиля, проекта и заявки)
    {
      path: '/profile/:id',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { requiresAuth: true } // <-- Убрали role: 'photographer'
    },
    { path: '/project/:id', name: 'project', component: () => import('@/views/ProjectView.vue') },
    { path: '/request/:id', name: 'request', component: () => import('@/views/RequestView.vue') },

    // ТОЛЬКО ДЛЯ ФОТОГРАФОВ (Создание и редактирование)
    {
      path: '/create-project',
      name: 'create-project',
      component: () => import('@/views/CreateProjectView.vue'),
      meta: { requiresAuth: true, role: 'photographer' }
    },
    {
      path: '/project/:id/edit',
      name: 'edit-project',
      component: () => import('@/views/CreateProjectView.vue'),
      meta: { requiresAuth: true, role: 'photographer' }
    },
    {
      path: '/edit-profile',
      name: 'edit-profile',
      component: () => import('@/views/EditProfileView.vue'),
      meta: { requiresAuth: true, role: 'photographer' }
    },
  ]
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (auth.user === null) await auth.fetchCurrentUser();

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' };
  }

  // Если заказчик лезет на страницы, доступные только фотографам -> на дашборд
  if (to.meta.role === 'photographer' && auth.isCustomer) {
    return { name: 'dashboard' };
  }

  // Если фотограф лезет на страницы, доступные только заказчикам -> на свой профиль
  if (to.meta.role === 'customer' && auth.isPhotographer) {
    return { name: 'profile', params: { id: auth.user?.id } };
  }
});

export default router;
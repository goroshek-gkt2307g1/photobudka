<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { API } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const profile = ref<any>(null);
const projects = ref<any[]>([]);
const loading = ref(true);
const error = ref('');

// === Фильтры портфолио ===
const filterDate = ref('');
const filterGenre = ref('');
const brokenCovers = ref<number[]>([]);

// === Состояния для модалки заявок ===
const isRequestsModalOpen = ref(false);
const incomingRequests = ref<any[]>([]);
const isLoadingRequests = ref(false);
const requestsError = ref('');

// === Состояния для раскрытия длинных комментариев ===
const expandedComments = ref<number[]>([]);

const toggleComment = (requestId: number) => {
  if (expandedComments.value.includes(requestId)) {
    expandedComments.value = expandedComments.value.filter(id => id !== requestId);
  } else {
    expandedComments.value.push(requestId);
  }
};

const isOwner = computed(() => {
  return auth.isAuthenticated && auth.user?.id === profile.value?.user_id_FK;
});

// ===== ФОРМАТИРОВАНИЕ ДАТЫ =====
const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateString;
};

const handleImageError = (projectId: number) => {
  if (!brokenCovers.value.includes(projectId)) {
    brokenCovers.value.push(projectId);
  }
};

const getCoverUrl = (url: string) => {
  if (!url) return '';
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}t=${Date.now()}`;
};

const filteredProjects = computed(() => {
  return projects.value.filter((proj) => {
    if (filterDate.value && proj.shoot_date !== filterDate.value) return false;
    if (filterGenre.value) {
      const search = filterGenre.value.toLowerCase().trim();
      const projGenre = (proj.genre || '').toLowerCase();
      if (!projGenre.includes(search)) return false;
    }
    return true;
  });
});

const isFilterActive = computed(() => {
  return !!filterDate.value || !!filterGenre.value;
});

const resetFilters = () => {
  filterDate.value = '';
  filterGenre.value = '';
};

// === Загрузка заявок ===
const openRequestsModal = async () => {
  isRequestsModalOpen.value = true;
  requestsError.value = '';
  if (!profile.value?.id) return;

  isLoadingRequests.value = true;
  try {
    incomingRequests.value = await API.requests.getByPhotographer(profile.value.id);
  } catch (e: any) {
    requestsError.value = e.message || 'Не удалось загрузить заявки';
  } finally {
    isLoadingRequests.value = false;
  }
};

// === Смена статуса заявки ===
const updateRequestStatus = async (requestId: number, newStatus: string) => {
  try {
    await API.requests.updateStatus(requestId, newStatus);
    const req = incomingRequests.value.find(r => r.id === requestId);
    if (req) req.status = newStatus;
  } catch (e: any) {
    alert('Ошибка смены статуса: ' + (e.message || 'неизвестная ошибка'));
  }
};

onMounted(async () => {
  try {
    const userId = Number(route.params.id);
    const allProfiles = await API.profiles.getAll();
    const foundProfile = allProfiles.find((p: any) => p.user_id_FK === userId);

    if (!foundProfile) {
      if (auth.user?.id === userId) {
        router.push('/edit-profile');
        return;
      }
      error.value = 'Профиль не найден';
      return;
    }

    profile.value = foundProfile;
    const allProjects = await API.projects.getByProfile(profile.value.id);
    
    // ФИЛЬТРУЕМ ПРОЕКТЫ: оставляем только те, где есть хотя бы 1 фото
    const projectsWithPhotos = [];
    for (const proj of allProjects) {
      const photos = await API.photos.getByProject(proj.id);
      if (photos.length > 0) {
        projectsWithPhotos.push(proj);
      }
    }

    if (isOwner.value) {
      projects.value = projectsWithPhotos;
    } else {
      projects.value = projectsWithPhotos.filter((p: any) => !p.is_private);
    }
  } catch (e) {
    console.error(e);
    error.value = 'Ошибка загрузки профиля';
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div v-if="loading" class="status">Загрузка...</div>
  <div v-else-if="error" class="status error">{{ error }}</div>
  
  <div v-else-if="profile" class="profile-wrapper">
    <div class="profile-top">
      <div class="avatar">
        <img v-if="profile.avatar_url" :src="profile.avatar_url" alt="Аватар" />
      </div>
      <div class="profile-info">
        <h1 class="title">{{ profile.photographer_name }}</h1>
        <p class="city">{{ profile.city || 'Город не указан' }} · снимает с 2014 года</p>
      </div>
    </div>

    <div class="profile-content">
      <aside class="sidebar">
        <h2 class="sidebar-title">О фотографе</h2>
        <p class="desc">{{ profile.description || 'Описание пока не добавлено.' }}</p>
        
        <p class="label">Жанры</p>
        <p class="genres">{{ profile.genres || 'Не указаны' }}</p>
        
        <div class="price-box">
          <span class="price-label">Стоимость съемки</span>
          <span class="price-value">от {{ profile.price_hour }} ₽</span>
        </div>

        <template v-if="isOwner">
          <RouterLink to="/create-project" class="t-btnflex action-btn">Создать проект</RouterLink>
          <RouterLink to="/edit-profile" class="t-btnflex action-btn outline">Редактировать профиль</RouterLink>
          
          <button @click="openRequestsModal" class="t-btnflex action-btn outline" style="margin-top: 12px;">
            Входящие заявки
          </button>
        </template>
        <template v-else>
          <RouterLink :to="`/request/${profile.user_id_FK}`" class="t-btnflex action-btn">Оставить заявку</RouterLink>
        </template>
      </aside>

      <div class="portfolio">
        <h2 class="portfolio-title">Портфолио</h2>
        
        <div class="filters-container" v-if="projects.length > 0">
          <div class="filters">
            <input v-model="filterDate" type="date" class="vb-input" />
            <input v-model="filterGenre" type="text" class="vb-input" placeholder="Жанр" />
          </div>
          
          <button v-if="isFilterActive" @click="resetFilters" class="reset-filters-btn" title="Сбросить фильтры">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            Сбросить
          </button>
        </div>

        <!-- Заглушка (оставлена на случай прямого перехода) -->
        <div v-if="projects.length === 0" class="empty-state-box">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </div>
          <h2 class="empty-title">В портфолио пока нет проектов</h2>
          <p class="empty-desc">Добавьте первую съёмку — с обложкой, датой и жанром. Именно её увидят заказчики, когда откроют ваш профиль.</p>
          <RouterLink v-if="isOwner" to="/create-project" class="t-btnflex create-first-btn">
            Создать первый проект
          </RouterLink>
          <p class="empty-footnote">Проект можно сделать приватным — тогда его откроют только по паролю.</p>
        </div>

        <div v-else-if="filteredProjects.length === 0" class="empty-state-box">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h2 class="empty-title">Ничего не найдено</h2>
          <p class="empty-desc">Попробуйте изменить параметры поиска или сбросить фильтры.</p>
          <button @click="resetFilters" class="t-btnflex reset-empty-btn">
            Сбросить фильтры
          </button>
        </div>

        <div v-else class="projects-grid">
          <RouterLink 
            v-for="proj in filteredProjects" 
            :key="proj.id" 
            :to="`/project/${proj.id}`" 
            class="project-card"
          >
            <div class="proj-thumb">
              <div v-if="brokenCovers.includes(proj.id) || !proj.cover_photo_url" class="proj-thumb-placeholder">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
              </div>
              <img 
                v-else
                :src="getCoverUrl(proj.cover_photo_url)" 
                alt="" 
                @error="handleImageError(proj.id)"
              />
            </div>
            
            <div class="proj-info">
              <span class="proj-name">{{ proj.title }}</span>
              <span v-if="proj.genre" class="proj-genre">{{ proj.genre }}</span>
            </div>
          </RouterLink>
        </div>
      </div>
    </div>
  </div>

  <!-- === МОДАЛКА ВХОДЯЩИХ ЗАЯВОК === -->
  <!-- Остается без изменений, как в предыдущем ответе -->
  <Teleport to="body">
    <div v-if="isRequestsModalOpen" class="requests-modal-overlay" @click.self="isRequestsModalOpen = false">
      <div class="requests-modal">
        <button class="modal-close" @click="isRequestsModalOpen = false">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
        <h2 class="modal-title">Входящие заявки</h2>

        <div v-if="isLoadingRequests" class="status" style="padding: 40px;">Загрузка...</div>
        <div v-else-if="requestsError" class="error-box" style="margin: 20px 0;">{{ requestsError }}</div>
        <div v-else-if="incomingRequests.length === 0" class="empty-requests">
          У вас пока нет заявок
        </div>

        <div v-else class="requests-list">
          <div v-for="req in incomingRequests" :key="req.id" class="request-card-item">
            <div class="req-header">
              <h3 class="req-name">{{ req.name }}</h3>
              <select 
                :value="req.status || 'new'" 
                @change="updateRequestStatus(req.id, ($event.target as HTMLSelectElement).value)"
                class="status-select"
                :class="'status-' + (req.status || 'new')"
              >
                <option value="new">Новая</option>
                <option value="accepted">Принята</option>
                <option value="declined">Отклонена</option>
                <option value="completed">Выполнена</option>
              </select>
            </div>
            <p class="req-contact">{{ req.contact }}</p>
            <p class="req-meta">{{ req.desired_date ? formatDate(req.desired_date) : 'Дата не указана' }} · {{ req.genre || 'Без жанра' }}</p>
            
            <div class="req-comment-wrapper">
              <p class="req-comment" :class="{ 'expanded': expandedComments.includes(req.id) }">
                {{ req.comment || 'Комментарий отсутствует' }}
              </p>
              <button 
                v-if="req.comment && req.comment.length > 80" 
                @click="toggleComment(req.id)" 
                class="read-more-btn"
              >
                {{ expandedComments.includes(req.id) ? 'Скрыть' : 'Посмотреть полностью' }}
              </button>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          <button class="t-btnflex close-btn" @click="isRequestsModalOpen = false">Закрыть</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* ... (все стили профиля остаются прежними) ... */
.profile-wrapper { max-width: 1240px; margin: 0 auto; padding: 60px 20px; background: #fff; min-height: calc(100vh - 80px); }
.profile-top { display: flex; align-items: center; gap: 24px; padding-bottom: 30px; border-bottom: 1px solid var(--vb-line); margin-bottom: 40px; }
.avatar { width: 100px; height: 100px; border-radius: 50%; background: #f0f0f0; flex: none; overflow: hidden; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.profile-info { min-width: 0; flex: 1; }
.title { margin: 0; font-size: 28px; font-weight: 800; word-break: break-word; }
.city { margin: 6px 0 0; font-size: 15px; color: var(--vb-gray); word-break: break-word; }
.profile-content { display: grid; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); gap: 60px; align-items: start; }
.sidebar { min-width: 0; }
.sidebar-title { margin: 0 0 16px; font-size: 18px; font-weight: 800; color: var(--vb-burgundy); }
.desc { margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: var(--vb-gray); word-break: break-word; overflow-wrap: break-word; }
.label { margin: 0 0 8px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
.genres { margin: 0 0 24px; font-size: 14px; color: var(--vb-gray); word-break: break-word; }
.price-box { border: 1px solid var(--vb-line); padding: 16px; border-radius: 4px; margin-bottom: 24px; background: #fff; }
.price-label { display: block; font-size: 13px; color: var(--vb-gray); margin-bottom: 4px; }
.price-value { font-size: 22px; font-weight: 800; color: var(--vb-burgundy); }
.action-btn { width: 100%; margin-bottom: 12px; text-align: center; }
.action-btn.outline { background: #fff; color: var(--vb-burgundy); border: 1px solid var(--vb-burgundy); }
.action-btn.outline:hover { background: var(--vb-burgundy); color: #fff; }
.portfolio { min-width: 0; }
.portfolio-title { margin: 0 0 20px; font-size: 24px; font-weight: 800; }
.filters-container { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; gap: 16px; }
.filters { display: flex; gap: 12px; flex: 1; }
.filters .vb-input { max-width: 200px; width: 100%; }
.reset-filters-btn { display: inline-flex; align-items: center; gap: 6px; background: none; border: none; color: var(--vb-burgundy); font-size: 14px; font-weight: 600; cursor: pointer; padding: 8px 12px; border-radius: 4px; transition: background 0.2s; white-space: nowrap; }
.reset-filters-btn:hover { background: #fdfafb; }
.projects-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.project-card { text-decoration: none; color: inherit; display: flex; flex-direction: column; min-width: 0; }
.proj-thumb { width: 100%; aspect-ratio: 4/3; background: #f0f0f0; border-radius: 4px; margin-bottom: 12px; overflow: hidden; position: relative; }
.proj-thumb-placeholder { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #e4e4e4; color: #b0b0b0; }
.proj-thumb-placeholder svg { width: 32px; height: 32px; }
.proj-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.proj-info { display: flex; flex-direction: column; gap: 4px; }
.proj-name { font-size: 15px; font-weight: 600; word-break: break-word; overflow-wrap: break-word; line-height: 1.4; color: var(--vb-black); }
.proj-genre { font-size: 13px; color: var(--vb-gray); word-break: break-word; }
.status { text-align: center; padding: 80px; }
.empty-state-box { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 60px 40px; background: #fff; border: 1px solid var(--vb-line); border-radius: 6px; }
.empty-icon { color: var(--vb-black); margin-bottom: 20px; }
.empty-icon svg { width: 48px; height: 48px; }
.empty-title { margin: 0 0 12px; font-size: 22px; font-weight: 800; color: var(--vb-black); }
.empty-desc { margin: 0 0 24px; font-size: 15px; color: var(--vb-gray); max-width: 450px; line-height: 1.6; }
.create-first-btn { background: var(--vb-burgundy); color: #fff; padding: 0 32px; height: 48px; font-size: 16px; margin-bottom: 16px; text-decoration: none; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; transition: background 0.2s; }
.create-first-btn:hover { background: var(--vb-burgundy-deep); }
.empty-footnote { margin: 0; font-size: 13px; color: var(--vb-gray); }
.reset-empty-btn { background: #fff; color: var(--vb-burgundy); border: 1px solid var(--vb-burgundy); padding: 0 32px; height: 48px; font-size: 16px; font-weight: 600; border-radius: 4px; cursor: pointer; transition: all 0.2s; }
.reset-empty-btn:hover { background: var(--vb-burgundy); color: #fff; }

/* === МОДАЛКА ЗАЯВОК === */
.requests-modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.5);
  display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 20px;
}
.requests-modal {
  background: #fff; border-radius: 8px; width: 100%; max-width: 600px;
  padding: 32px; position: relative; box-shadow: 0 10px 40px rgba(0,0,0,0.2);
  max-height: 90vh; display: flex; flex-direction: column;
}
.modal-close {
  position: absolute; top: 16px; right: 16px; background: none; border: 1px solid var(--vb-line);
  width: 32px; height: 32px; border-radius: 4px; font-size: 20px; color: var(--vb-gray);
  cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s;
}
.modal-close:hover { color: var(--vb-black); border-color: var(--vb-black); }
.modal-title { margin: 0 0 24px; font-size: 22px; font-weight: 800; }
.requests-list { overflow-y: auto; padding-right: 10px; display: flex; flex-direction: column; gap: 16px; margin-bottom: 24px; }
.requests-list::-webkit-scrollbar { width: 8px; }
.requests-list::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 4px; }
.requests-list::-webkit-scrollbar-thumb { background: #ccc; border-radius: 4px; }

.request-card-item {
  background: #fff; border: 1px solid var(--vb-line); border-radius: 6px; padding: 20px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.02);
  min-width: 0; /* Защита от вылезания */
  width: 100%;
  box-sizing: border-box;
}
.req-header {
  display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 12px;
}
.req-name { margin: 0; font-size: 16px; font-weight: 700; word-break: break-word; }
.req-contact { margin: 0 0 6px; font-size: 14px; color: var(--vb-gray); word-break: break-word; }
.req-meta { margin: 0 0 10px; font-size: 14px; color: var(--vb-black); font-weight: 500; word-break: break-word; }

/* Блок комментария */
.req-comment-wrapper {
  margin-top: 8px;
  width: 100%;
  overflow: hidden;
}

.req-comment {
  margin: 0;
  font-size: 14px;
  color: var(--vb-gray);
  line-height: 1.5;
  font-style: italic;
  
  /* Обрезка в одну строку */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* Когда текст раскрыт */
.req-comment.expanded {
  white-space: normal; /* Разрешаем перенос строк */
  word-break: break-word; /* Чтобы длинные слова не вылезали */
}

/* Кнопка "Посмотреть полностью" */
.read-more-btn {
  background: none;
  border: none;
  padding: 0;
  margin-top: 6px;
  color: var(--vb-burgundy);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  transition: color 0.2s;
}

.read-more-btn:hover {
  color: var(--vb-burgundy-deep);
}

.empty-requests { text-align: center; padding: 40px; color: var(--vb-gray); }
.modal-actions { margin-top: auto; }
.close-btn { width: 100%; background: #fff; color: var(--vb-burgundy); border: 1px solid var(--vb-burgundy); height: 48px; }
.close-btn:hover { background: var(--vb-burgundy); color: #fff; }

/* Статусы */
.status-select {
  padding: 6px 10px; border-radius: 4px; border: 1px solid #ccc;
  font-size: 13px; font-weight: 600; cursor: pointer; outline: none;
  background-color: #fff;
}
.status-new { color: #6b5200; background-color: #fff0b8; border-color: #e6cc7a; }
.status-accepted { color: #0d6b3f; background-color: #d6f3e3; border-color: #a3e6c2; }
.status-declined { color: #b3261e; background-color: #fdf1f1; border-color: #f0c4c4; }
.status-completed { color: #1e3a8a; background-color: #dbeafe; border-color: #93c5fd; }

@media (max-width: 960px) { .profile-content { grid-template-columns: 1fr; gap: 40px; } }
@media (max-width: 600px) { 
  .projects-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } 
  .empty-state-box { padding: 40px 20px; } 
  .filters-container { flex-direction: column; align-items: flex-start; gap: 12px; }
  .filters { width: 100%; flex-direction: column; }
  .filters .vb-input { max-width: 100%; }
}
</style>
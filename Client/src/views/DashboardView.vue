<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { API } from '@/services/api';
import { useRouter } from 'vue-router';

const auth = useAuthStore();
const router = useRouter();

const requests = ref<any[]>([]);
const loading = ref(true);

onMounted(async () => {
  if (!auth.user) return;
  if (auth.isPhotographer) {
    router.push(`/profile/${auth.user.id}`);
    return;
  }
  try {
    requests.value = await API.requests.getByCustomer(auth.user.id);
  } catch (e) {
    console.error(e);
  } finally {
    loading.value = false;
  }
});

// Форматирование даты
const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateString;
};
</script>

<template>
  <div class="dash-wrapper">
    <!-- Шапка -->
    <div class="dash-header">
      <div>
        <h1 class="name">{{ auth.user?.name }}</h1>
        <p class="email">{{ auth.user?.email }}</p>
      </div>
    </div>

    <!-- 2 карточки -->
    <div class="cards-grid">
      <!-- Профиль -->
      <div class="card profile-card">
        <h2 class="card-name">{{ auth.user?.name }}</h2>
        <p class="card-email">{{ auth.user?.email }}</p>
        
        <button @click="router.push('/settings')" class="t-btnflex edit-btn">
          Редактировать
        </button>
      </div>

      <!-- Заявки -->
      <div class="card">
        <h2 class="section-title">Мои заявки</h2>
        
        <div v-if="loading" class="status">Загрузка...</div>
        <div v-else-if="requests.length === 0" class="empty">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
          </div>
          <p>У вас пока нет заявок</p>
        </div>

        <div v-else class="request-list">
          <div v-for="req in requests" :key="req.id" class="request-item">
            <div class="req-info">
              <!-- Выводим ИМЯ ФОТОГРАФА -->
              <span class="req-photographer">Фотограф: {{ req.photographer_name || 'Неизвестен' }}</span>
              <span class="req-meta">
                {{ formatDate(req.desired_date) }} 
                <span v-if="req.genre"> · {{ req.genre }}</span>
              </span>
              <span v-if="req.comment" class="req-comment">{{ req.comment }}</span>
            </div>
            
            <!-- Бейджи статусов -->
            <span class="badge" :class="{
              'badge-new': req.status === 'new',
              'badge-accepted': req.status === 'accepted',
              'badge-declined': req.status === 'declined',
              'badge-completed': req.status === 'completed'
            }">
              {{ 
                req.status === 'new' ? 'Ожидает' : 
                req.status === 'accepted' ? 'Принята' : 
                req.status === 'declined' ? 'Отклонена' :
                req.status === 'completed' ? 'Выполнена' : 'Ожидает'
              }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dash-wrapper { max-width: 1000px; margin: 0 auto; padding: 60px 20px; background: var(--vb-bg); min-height: 100vh; }

.dash-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 1px solid var(--vb-line);
  padding-bottom: 30px;
  margin-bottom: 40px;
}
.name { margin: 0; font-size: 28px; font-weight: 800; }
.email { margin: 6px 0 0; font-size: 15px; color: var(--vb-gray); }

.cards-grid { display: grid; grid-template-columns: 1fr 1.5fr; gap: 24px; }

.card {
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 32px;
}

/* Центрирование профиля */
.profile-card { 
  text-align: center; 
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.card-name { margin: 0; font-size: 22px; font-weight: 700; }
.card-email { margin: 6px 0 20px; font-size: 14px; color: var(--vb-gray); }

.edit-btn {
  background: #fff;
  color: var(--vb-burgundy);
  border: 1px solid var(--vb-burgundy);
  padding: 0 32px;
  height: 44px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.edit-btn:hover {
  background: var(--vb-burgundy);
  color: #fff;
}

.section-title { margin: 0 0 24px; font-size: 18px; font-weight: 700; }

/* Стили для списка заявок */
.request-list { display: flex; flex-direction: column; gap: 16px; }

.request-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 16px;
  background: #fafafa;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  gap: 16px;
}

.req-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.req-photographer { font-size: 15px; font-weight: 700; color: var(--vb-black); }
.req-meta { font-size: 13px; color: var(--vb-gray); }
.req-comment { 
  font-size: 13px; 
  color: var(--vb-gray); 
  font-style: italic; 
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Бейджи */
.badge { 
  padding: 6px 12px; 
  border-radius: 4px; 
  font-size: 12px; 
  font-weight: 700; 
  white-space: nowrap;
}
.badge-new { background: #fff0b8; color: #6b5200; }
.badge-accepted { background: #d6f3e3; color: #0d6b3f; }
.badge-declined { background: #fdf1f1; color: #b3261e; }
.badge-completed { background: #dbeafe; color: #1e3a8a; }

.empty { padding: 40px; text-align: center; color: var(--vb-gray); }
.empty-icon { color: #ccc; margin-bottom: 12px; }
.empty-icon svg { width: 40px; height: 40px; }
.status { text-align: center; padding: 40px; color: var(--vb-gray); }

@media (max-width: 760px) { 
  .cards-grid { grid-template-columns: 1fr; } 
  .request-item { flex-direction: column; }
  .badge { align-self: flex-start; margin-top: 8px; }
}
</style>
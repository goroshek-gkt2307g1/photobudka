<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { API } from '@/services/api';

interface Profile {
  id: number;
  user_id_FK: number;
  photographer_name: string;
  city: string;
  genres: string;
  price_hour: number;
  avatar_url?: string;
}

const profiles = ref<Profile[]>([]);
const loading = ref(true);
const catalogRef = ref<HTMLElement | null>(null);

// === Управление видимостью фильтров ===
const isFiltersVisible = ref(true);
const isTransitioning = ref(false);

// === Фильтры ===
const filterCity = ref('');
const filterGenre = ref('');
const filterPriceString = ref('');

const filterPrice = computed(() => {
  if (!filterPriceString.value) return null;
  const num = Number(filterPriceString.value);
  return isNaN(num) ? null : num;
});

const handlePriceInput = (event: Event) => {
  const target = event.target as HTMLInputElement;
  let value = target.value.replace(/\D/g, '').slice(0, 10);
  filterPriceString.value = value;
  target.value = value;
};

const isFilterActive = computed(() => {
  return !!filterCity.value || !!filterGenre.value || filterPrice.value !== null;
});

const resetFilters = () => {
  filterCity.value = '';
  filterGenre.value = '';
  filterPriceString.value = '';
};

const filteredProfiles = computed(() => {
  return profiles.value.filter((p) => {
    if (filterCity.value) {
      const searchCity = filterCity.value.toLowerCase().trim();
      if (!(p.city || '').toLowerCase().includes(searchCity)) return false;
    }
    if (filterGenre.value) {
      const searchGenre = filterGenre.value.toLowerCase().trim();
      if (!(p.genres || '').toLowerCase().includes(searchGenre)) return false;
    }
    if (filterPrice.value !== null && filterPrice.value > 0) {
      if (p.price_hour > filterPrice.value) return false;
    }
    return true;
  });
});

const scrollToCatalog = () => {
  if (!catalogRef.value) return;
  const targetY = catalogRef.value.getBoundingClientRect().top + window.scrollY - 80;
  const startY = window.scrollY;
  const distance = targetY - startY;
  const duration = 600;
  let startTime: number | null = null;

  const step = (timestamp: number) => {
    if (!startTime) startTime = timestamp;
    const progress = Math.min((timestamp - startTime) / duration, 1);
    const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    window.scrollTo(0, startY + distance * ease);
    if (progress < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
};

const toggleFilters = () => {
  isTransitioning.value = true;
  isFiltersVisible.value = !isFiltersVisible.value;
};

onMounted(async () => {
  try {
    // ВСЕГО ОДИН ЗАПРОС НА СЕРВЕР
    profiles.value = await API.profiles.getCatalog();
  } catch (e) {
    console.error('Ошибка загрузки каталога', e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <!-- Шаблон остается точно таким же, как в прошлом ответе -->
  <div class="home-wrapper">
    <section class="hero">
      <h1 class="hero-title">Найдите своего фотографа</h1>
      <p class="hero-subtitle">Лучшие специалисты для ваших важных моментов</p>
      <button @click="scrollToCatalog" class="t-btnflex hero-btn">
        Смотреть каталог
      </button>
    </section>

    <section ref="catalogRef" id="catalog" class="catalog">
      <div class="catalog-header">
        <h2 class="catalog-title">Каталог фотографов</h2>
        
        <div class="header-actions">
          <button @click="toggleFilters" class="toggle-filters-btn">
            <svg v-if="isFiltersVisible" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
            {{ isFiltersVisible ? 'Скрыть фильтры' : 'Показать фильтры' }}
          </button>

          <button v-if="isFilterActive" @click="resetFilters" class="reset-filters-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            Сбросить
          </button>
        </div>
      </div>
      
      <div v-if="loading" class="status">Загрузка...</div>
      
      <div v-show="!loading" class="catalog-layout" :class="{ 'hide-sidebar': !isFiltersVisible && !isTransitioning }">
        
        <Transition name="slide-fade" @after-leave="isTransitioning = false" @after-enter="isTransitioning = false">
          <aside v-if="isFiltersVisible" class="filters-sidebar">
            <div class="filter-group">
              <label class="filter-label" for="filterCity">Город</label>
              <input id="filterCity" v-model="filterCity" type="text" class="vb-input" placeholder="Например, Москва" maxlength="50" />
            </div>
            <div class="filter-group">
              <label class="filter-label" for="filterGenre">Жанр</label>
              <input id="filterGenre" v-model="filterGenre" type="text" class="vb-input" placeholder="Свадьба, Портрет..." maxlength="50" />
            </div>
            <div class="filter-group">
              <label class="filter-label" for="filterPrice">Цена до (₽)</label>
              <input id="filterPrice" :value="filterPriceString" @input="handlePriceInput" type="text" class="vb-input" placeholder="Например, 5000" inputmode="numeric" />
            </div>
          </aside>
        </Transition>

        <div class="catalog-content">
          <div v-if="filteredProfiles.length === 0" class="empty-state-box">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <h2 class="empty-title">Ничего не найдено</h2>
            <p class="empty-desc">Попробуйте изменить параметры поиска или сбросить фильтры.</p>
            <button @click="resetFilters" class="t-btnflex reset-btn">Сбросить фильтры</button>
          </div>

          <div v-else class="catalog-grid" :class="{ 'grid-wide': !isFiltersVisible }">
            <RouterLink v-for="p in filteredProfiles" :key="p.id" :to="`/profile/${p.user_id_FK}`" class="photographer-card">
              <div class="card-thumb"><img v-if="p.avatar_url" :src="p.avatar_url" alt="" /></div>
              <div class="card-info">
                <div class="info-left">
                  <span class="name">{{ p.photographer_name }}</span>
                  <span class="city">{{ p.city }}</span>
                  <span class="genres">{{ p.genres }}</span>
                </div>
                <span class="price">от {{ p.price_hour }} ₽</span>
              </div>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.catalog-layout { 
  display: grid; 
  grid-template-columns: 280px minmax(0, 1fr); 
  gap: 40px; 
  align-items: start; 
  /* Убираем transition с самого grid, чтобы не было дерганья */
}

/* НОВЫЕ СТИЛИ ДЛЯ ПЛАВНОГО СКРЫТИЯ БЕЗ СКАЧКОВ */
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease;
  max-width: 280px; /* Фиксируем ширину во время анимации */
  overflow: hidden;
}

.slide-fade-enter-from,
.slide-fade-leave-to {
  opacity: 0;
  max-width: 0; /* Плавно схлопываем ширину до нуля */
  padding-left: 0;
  padding-right: 0;
  margin-right: -40px; /* Компенсируем gap в 40px, чтобы сетка плавно съезжала */
}

/* Остальные стили (карточки, фильтры) без изменений */
.filters-sidebar { 
  background: #fafafa; border: 1px solid var(--vb-line); 
  border-radius: 6px; padding: 24px; position: sticky; top: 100px; 
}

/* === Базовые стили === */
.home-wrapper { background: #fff; min-height: 100vh; padding-bottom: 80px; }
.hero { max-width: 820px; margin: 0 auto; padding: 80px 20px; text-align: center; }
.hero-title { margin: 0; font-size: 42px; font-weight: 800; letter-spacing: -0.03em; word-break: break-word; line-height: 1.15; }
.hero-subtitle { margin: 16px 0 0; font-size: 16px; color: var(--vb-gray); }
.hero-btn { margin-top: 30px; display: inline-flex; text-decoration: none; border: none; cursor: pointer; font-family: inherit; }

.catalog { max-width: 1240px; margin: 0 auto; padding: 0 20px; }
.catalog-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 30px; border-bottom: 1px solid var(--vb-line); padding-bottom: 20px; flex-wrap: wrap; gap: 16px; }
.catalog-title { margin: 0; font-size: 28px; font-weight: 800; }

.header-actions { display: flex; gap: 16px; align-items: center; }

.toggle-filters-btn, .reset-filters-btn { 
  display: inline-flex; align-items: center; gap: 6px; 
  background: none; border: none; color: var(--vb-burgundy); 
  font-size: 14px; font-weight: 600; cursor: pointer; padding: 6px 12px; 
  border-radius: 4px; transition: background 0.2s; 
}
.toggle-filters-btn:hover, .reset-filters-btn:hover { background: #fdfafb; }
.toggle-filters-btn { color: var(--vb-black); }
.toggle-filters-btn:hover { background: #f0f0f0; }

.catalog-layout.hide-sidebar {
  grid-template-columns: minmax(0, 1fr); /* На всю ширину */
}

.filter-group { margin-bottom: 20px; }
.filter-group:last-child { margin-bottom: 0; }
.filter-label { display: block; margin-bottom: 8px; font-size: 14px; font-weight: 600; color: var(--vb-black); }

.catalog-content { min-width: 0; min-height: 550px; }

/* Автоматическая сетка: карточки сами подстраиваются */
.catalog-grid { 
  display: grid; 
  /* Уменьшили карточки до 220px, чтобы влезало больше */
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); 
  gap: 20px; 
  transition: all 0.3s ease;
}

/* Когда фильтры скрыты, делаем карточки чуть крупнее (или даем им растянуться) */
.grid-wide {
  /* 240px - оптимально для 4 колонок при скрытых фильтрах */
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); 
}

/* Карточки */
.photographer-card { 
  background: #fff; border: 1px solid var(--vb-line); 
  border-radius: 4px; overflow: hidden; text-decoration: none; 
  color: inherit; transition: box-shadow 0.2s, transform 0.2s; 
  display: flex; flex-direction: column; min-width: 0; 
}
.photographer-card:hover { 
  box-shadow: 0 4px 12px rgba(0,0,0,0.08); 
  transform: translateY(-2px);
}
.card-thumb { width: 100%; aspect-ratio: 4/3; background: #f5f5f5; overflow: hidden; }
.card-thumb img { width: 100%; height: 100%; object-fit: cover; }

/* Уменьшаем паддинги и шрифты в карточках */
.card-info { 
  display: flex; justify-content: space-between; align-items: flex-start; 
  padding: 12px; border-top: 1px solid var(--vb-line); gap: 8px; 
}
.info-left { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.name { font-size: 15px; font-weight: 700; word-break: break-word; }
.city { font-size: 12px; color: var(--vb-gray); word-break: break-word; }
.genres { font-size: 12px; color: var(--vb-gray); word-break: break-word; }
.price { font-size: 13px; font-weight: 700; color: var(--vb-burgundy); white-space: nowrap; }

.status { text-align: center; padding: 40px; color: var(--vb-gray); }

/* Заглушка */
.empty-state-box { 
  display: flex; flex-direction: column; align-items: center; justify-content: center; 
  text-align: center; padding: 60px 40px; background: #fff; 
  border: 1px solid var(--vb-line); border-radius: 6px; min-height: 550px; 
}
.empty-icon { color: var(--vb-black); margin-bottom: 20px; }
.empty-icon svg { width: 48px; height: 48px; }
.empty-title { margin: 0 0 12px; font-size: 22px; font-weight: 800; color: var(--vb-black); }
.empty-desc { margin: 0 0 24px; font-size: 15px; color: var(--vb-gray); max-width: 450px; line-height: 1.6; }
.reset-btn { background: #fff; color: var(--vb-burgundy); border: 1px solid var(--vb-burgundy); padding: 0 32px; height: 48px; font-size: 16px; font-weight: 600; border-radius: 4px; cursor: pointer; transition: all 0.2s; }
.reset-btn:hover { background: var(--vb-burgundy); color: #fff; }

/* Анимация появления фильтров */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

/* === АДАПТИВ === */
@media (max-width: 1024px) {
  .catalog-layout { grid-template-columns: 240px minmax(0, 1fr); gap: 24px; }
  .hero-title { font-size: 36px; }
}

@media (max-width: 850px) {
  .catalog-layout { grid-template-columns: 1fr; gap: 30px; }
  /* Скрываем кнопку переключения фильтров на мобильных, т.к. фильтры и так горизонтально */
  .toggle-filters-btn { display: none; }
  
  .filters-sidebar { 
    position: static; display: grid; grid-template-columns: repeat(3, 1fr); 
    gap: 16px; padding: 16px; 
  }
  .filter-group { margin-bottom: 0; }
  .catalog-grid { grid-template-columns: repeat(2, 1fr); }
  
  .catalog-content, .empty-state-box { min-height: 400px; }
}

@media (max-width: 600px) {
  .hero { padding: 60px 16px; }
  .hero-title { font-size: 32px; }
  .hero-subtitle { font-size: 15px; }
  .hero-btn { width: 100%; justify-content: center; }
  .catalog { padding: 0 16px; }
  .catalog-header { flex-direction: column; align-items: flex-start; gap: 12px; }
  .catalog-title { font-size: 24px; }
  .filters-sidebar { grid-template-columns: 1fr; gap: 12px; }
  .catalog-grid { grid-template-columns: 1fr; gap: 16px; }
}
</style>
<script setup lang="ts">
import { ref, onMounted, computed, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { API } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const project = ref<any>(null);
const photos = ref<any[]>([]);
const loading = ref(true);
const uploadLoading = ref(false);

// === Состояния для модалки загрузки ===
const isUploadModalOpen = ref(false);
const isDraggingFiles = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const uploadError = ref('');

// === Состояния для выбора и удаления ===
const selectedPhotos = ref<number[]>([]);

// ===== Кнопка Назад =====
const goBack = () => {
  if (project.value?.user_id_FK) {
    router.push(`/profile/${project.value.user_id_FK}`);
  } else {
    router.push('/');
  }
};

// ===== Форматирование даты =====
const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateString;
};

const isAllSelected = computed(() => {
  return photos.value.length > 0 && selectedPhotos.value.length === photos.value.length;
});

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedPhotos.value = [];
  } else {
    selectedPhotos.value = photos.value.map(p => p.id);
  }
};

// === Состояния для лайтбокса ===
const lightboxIndex = ref<number | null>(null);
const isLightboxOpen = computed(() => lightboxIndex.value !== null);

const isOwner = computed(() => {
  return auth.isAuthenticated && auth.user?.id === project.value?.user_id_FK;
});

const loadProject = async () => {
  try {
    const id = Number(route.params.id);
    project.value = await API.projects.getById(id);
    photos.value = await API.photos.getByProject(id);
  } catch (e) {
    console.error(e);
  } finally {
    loading.value = false;
  }
};

onMounted(async () => {
  await loadProject();
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
});

// === Логика Лайтбокса ===
const openLightbox = (index: number) => {
  lightboxIndex.value = index;
  document.body.style.overflow = 'hidden';
};

const closeLightbox = () => {
  lightboxIndex.value = null;
  document.body.style.overflow = '';
};

const nextPhoto = () => {
  if (lightboxIndex.value === null) return;
  lightboxIndex.value = (lightboxIndex.value + 1) % photos.value.length;
};

const prevPhoto = () => {
  if (lightboxIndex.value === null) return;
  lightboxIndex.value = (lightboxIndex.value - 1 + photos.value.length) % photos.value.length;
};

const handleKeydown = (e: KeyboardEvent) => {
  if (!isLightboxOpen.value) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowRight') nextPhoto();
  if (e.key === 'ArrowLeft') prevPhoto();
};

// === Логика выбора и удаления ===
const togglePhotoSelection = (photoId: number, event: Event) => {
  event.stopPropagation();
  if (selectedPhotos.value.includes(photoId)) {
    selectedPhotos.value = selectedPhotos.value.filter(id => id !== photoId);
  } else {
    selectedPhotos.value.push(photoId);
  }
};

const deleteSelectedPhotos = async () => {
  if (!confirm(`Удалить выбранные фото (${selectedPhotos.value.length})?`)) return;
  
  try {
    for (const id of selectedPhotos.value) {
      await API.photos.delete(id);
    }
    photos.value = await API.photos.getByProject(project.value.id);
    selectedPhotos.value = [];
  } catch (e: any) {
    alert('Ошибка при удалении: ' + (e.message || 'неизвестная ошибка'));
  }
};

// === Логика загрузки файлов (Модалка) ===
const openUploadModal = () => {
  uploadError.value = '';
  isUploadModalOpen.value = true;
};

const closeUploadModal = () => {
  isUploadModalOpen.value = false;
  isDraggingFiles.value = false;
  uploadError.value = '';
  if (fileInput.value) fileInput.value.value = '';
};

// Валидация файлов перед загрузкой
const validateFiles = (files: File[]): boolean => {
  if (files.length === 0) return false;

  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const maxSize = 10 * 1024 * 1024; // 10 MB

  for (const file of files) {
    if (!allowedMimeTypes.includes(file.type)) {
      uploadError.value = `Файл "${file.name}" имеет недопустимый формат. Разрешены только JPG, PNG, WEBP, GIF.`;
      return false;
    }
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !allowedExtensions.includes(ext)) {
      uploadError.value = `Файл "${file.name}" имеет подозрительное расширение.`;
      return false;
    }
    if (file.size > maxSize) {
      uploadError.value = `Файл "${file.name}" слишком большой. Максимум 10 МБ.`;
      return false;
    }
  }
  return true;
};

const onFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    handleFiles(target.files);
  }
};

const onDropFiles = (e: DragEvent) => {
  e.preventDefault();
  isDraggingFiles.value = false;
  if (e.dataTransfer?.files) {
    handleFiles(e.dataTransfer.files);
  }
};

const handleFiles = (files: FileList) => {
  uploadError.value = '';
  const fileArray = Array.from(files);
  if (!validateFiles(fileArray)) {
    if (fileInput.value) fileInput.value.value = '';
    return;
  }
  uploadFiles(fileArray);
};

const uploadFiles = async (files: File[]) => {
  const list = files.slice(0, 50);
  const dt = new DataTransfer();
  list.forEach(f => dt.items.add(f));

  uploadLoading.value = true;
  try {
    await API.photos.upload(project.value.id, dt.files);
    photos.value = await API.photos.getByProject(project.value.id);
    closeUploadModal();
  } catch (e: any) {
    uploadError.value = e.message || 'Ошибка загрузки';
  } finally {
    uploadLoading.value = false;
  }
};
</script>

<template>
  <div v-if="loading" class="status">Загрузка...</div>
  
  <div v-else-if="project" class="project-wrapper">
    
    <!-- Кнопка Назад -->
    <button type="button" class="back-btn" @click="goBack">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12"></line>
        <polyline points="12 19 5 12 12 5"></polyline>
      </svg>
      Назад в портфолио
    </button>

    <!-- Шапка проекта -->
    <div class="project-header">
      <h1 class="title">{{ project.title }}</h1>
      <p class="meta">{{ formatDate(project.shoot_date) }} · {{ project.genre }}</p>
      <p class="desc">{{ project.description }}</p>

      <div v-if="isOwner" class="owner-actions">
        <RouterLink :to="`/project/${project.id}/edit`" class="t-btnflex outline-btn">
          Редактировать проект
        </RouterLink>
        <button class="t-btnflex outline-btn" @click="openUploadModal">
          Добавить фото
        </button>
      </div>
    </div>

    <!-- Если фото есть ИЛИ это владелец -->
    <template v-if="photos.length > 0 || isOwner">
      
      <!-- Панель массового выделения -->
      <div v-if="isOwner && photos.length > 0" class="select-all-bar">
        <label class="checkbox-label">
          <input 
            type="checkbox" 
            :checked="isAllSelected" 
            @change="toggleSelectAll"
            class="photo-check"
            style="position: static; margin-right: 8px;"
          />
          Выбрать все фото
        </label>

        <div v-if="selectedPhotos.length > 0" class="delete-actions">
          <span>Выбрано: <strong>{{ selectedPhotos.length }}</strong></span>
          <button @click="deleteSelectedPhotos" class="delete-btn">Удалить</button>
        </div>
      </div>

      <!-- Сетка фото -->
      <div class="gallery-grid" v-if="photos.length > 0">
        <div 
          v-for="(photo, index) in photos" 
          :key="photo.id" 
          class="photo-item"
          @click="openLightbox(index)"
        >
          <img :src="photo.file_path" alt="Фото" draggable="false" />
          <input 
            v-if="isOwner"
            type="checkbox" 
            class="photo-check" 
            :checked="selectedPhotos.includes(photo.id)"
            @click="(e) => togglePhotoSelection(photo.id, e)"
          />
        </div>
      </div>

      <!-- Заглушка для владельца (если фото нет) -->
      <div v-else class="empty-state-box">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
          </svg>
        </div>
        <h2 class="empty-title">В проекте пока нет фотографий</h2>
        <p class="empty-desc">
          Добавьте снимки, чтобы заказчики увидели ваш профессионализм.
        </p>
        <button v-if="isOwner" class="t-btnflex create-first-btn" @click="openUploadModal">
          Загрузить первые фото
        </button>
      </div>

    </template>

    <!-- Если фото нет и это НЕ владелец (Заказчик) -->
    <div v-else class="empty-state-box">
      <div class="empty-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </div>
      <h2 class="empty-title">Фотографии скоро появятся</h2>
      <p class="empty-desc">
        Автор пока не загрузил снимки в этот проект. Пожалуйста, зайдите позже.
      </p>
    </div>

  </div>

  <!-- === МОДАЛЬНОЕ ОКНО ЗАГРУЗКИ === -->
  <div v-if="isUploadModalOpen" class="upload-modal-overlay" @click.self="closeUploadModal">
    <div class="upload-modal">
      <button class="modal-close" @click="closeUploadModal">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
      
      <div 
        class="drop-zone"
        :class="{ 'is-dragging': isDraggingFiles }"
        @dragover.prevent="isDraggingFiles = true"
        @dragleave.prevent="isDraggingFiles = false"
        @drop.prevent="onDropFiles"
      >
        <div class="drop-zone-content">
          <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>

          <input 
            type="file" 
            ref="fileInput" 
            multiple 
            accept=".jpg, .jpeg, .png, .webp, .gif" 
            style="display: none" 
            @change="onFileSelect"
          />
          
          <button type="button" class="t-btnflex browse-btn" @click="fileInput?.click()">
            {{ uploadLoading ? 'Загрузка...' : 'Обзор файлов' }}
          </button>
          
          <p class="drop-hint">или перетащите фотографии сюда для загрузки</p>
          <p class="drop-formats">Разрешены: JPG, PNG, WEBP, GIF. До 10 МБ.</p>
          
          <div v-if="uploadError" class="upload-error">{{ uploadError }}</div>
        </div>
      </div>
    </div>
  </div>

  <!-- === ЛАЙТБОКС === -->
  <div v-if="isLightboxOpen" class="lightbox" @click.self="closeLightbox">
    <button class="lb-close" @click="closeLightbox">×</button>
    <button class="lb-prev" @click.stop="prevPhoto">‹</button>
    <button class="lb-next" @click.stop="nextPhoto">›</button>
    <div class="lb-content" @click.stop>
      <img :src="photos[lightboxIndex!]?.file_path" alt="Просмотр" draggable="false" />
      <div class="lb-counter">{{ lightboxIndex! + 1 }} / {{ photos.length }}</div>
    </div>
  </div>
</template>

<style scoped>
.project-wrapper { 
  max-width: 1240px; 
  margin: 0 auto; 
  padding: 40px 20px 80px; 
  background: #fff; 
  min-height: calc(100vh - 80px); 
}

/* Стили для кнопки Назад */
.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: none;
  color: var(--vb-gray);
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  padding: 0;
  margin-bottom: 24px;
  transition: color 0.2s;
}
.back-btn:hover {
  color: var(--vb-burgundy);
}

.project-header { padding-bottom: 30px; border-bottom: 1px solid var(--vb-line); margin-bottom: 30px; }
.title { margin: 0; font-size: 32px; font-weight: 800; letter-spacing: -0.02em; word-break: break-word; }
.meta { margin: 10px 0 0; font-size: 14px; color: var(--vb-gray); word-break: break-word; }
.desc { margin: 14px 0 0; font-size: 15px; color: var(--vb-gray); line-height: 1.6; max-width: 100%; word-break: break-word; overflow-wrap: break-word; }
.owner-actions { margin-top: 20px; display: flex; gap: 12px; flex-wrap: wrap; }
.outline-btn { background: #fff; color: var(--vb-burgundy); border: 1px solid var(--vb-burgundy); height: 40px; padding: 0 20px; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; border-radius: 4px; transition: all 0.2s; }
.outline-btn:hover { background: var(--vb-burgundy); color: #fff; }
.select-all-bar { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: #fafafa; border: 1px solid var(--vb-line); border-radius: 4px; margin-bottom: 20px; }
.checkbox-label { display: flex; align-items: center; cursor: pointer; font-weight: 600; font-size: 14px; }
.delete-actions { display: flex; align-items: center; gap: 16px; font-size: 14px; }
.delete-btn { background: var(--vb-burgundy); color: white; border: none; padding: 8px 16px; border-radius: 4px; font-weight: 600; cursor: pointer; }
.delete-btn:hover { background: var(--vb-burgundy-deep); }
.gallery-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.photo-item { position: relative; aspect-ratio: 1/1; background: #f0f0f0; border-radius: 4px; overflow: hidden; cursor: pointer; }
.photo-item img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.2s; user-select: none; }
.photo-item:hover img { transform: scale(1.03); }
.photo-check { position: absolute; top: 10px; left: 10px; width: 20px; height: 20px; cursor: pointer; accent-color: var(--vb-burgundy); z-index: 2; }
.status { text-align: center; padding: 80px; }
.empty-state-box { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 60px 40px; background: #fafafa; border: 1px solid var(--vb-line); border-radius: 6px; }
.empty-icon { color: var(--vb-black); margin-bottom: 20px; }
.empty-icon svg { width: 48px; height: 48px; }
.empty-title { margin: 0 0 12px; font-size: 22px; font-weight: 800; color: var(--vb-black); }
.empty-desc { margin: 0 0 24px; font-size: 15px; color: var(--vb-gray); max-width: 400px; line-height: 1.6; }
.create-first-btn { background: var(--vb-burgundy); color: #fff; border: none; padding: 0 32px; height: 48px; font-size: 16px; font-weight: 600; border-radius: 4px; cursor: pointer; transition: background 0.2s; }
.create-first-btn:hover { background: var(--vb-burgundy-deep); }

/* === МОДАЛКА === */
.upload-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 20px; }
.upload-modal { background: #fff; border-radius: 8px; width: 100%; max-width: 540px; padding: 40px; position: relative; box-shadow: 0 10px 40px rgba(0,0,0,0.15); animation: fadeIn 0.2s ease; }
.modal-close { position: absolute; top: 16px; right: 16px; background: none; border: none; color: var(--vb-gray); cursor: pointer; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 50%; transition: background 0.2s, color 0.2s; }
.modal-close:hover { background: #f0f0f0; color: var(--vb-black); }
.drop-zone { border: 2px dashed #d1d1d1; border-radius: 8px; padding: 40px 20px; text-align: center; transition: all 0.2s; background: #fff; }
.drop-zone.is-dragging { border-color: var(--vb-burgundy); background: #fdfafb; }
.drop-zone-content { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; }
.upload-icon { width: 56px; height: 56px; color: var(--vb-gray); margin-bottom: 8px; }
.browse-btn { background: var(--vb-burgundy); color: #fff; border: none; padding: 12px 36px; border-radius: 4px; font-weight: 600; cursor: pointer; font-size: 15px; transition: background 0.2s; }
.browse-btn:hover { background: var(--vb-burgundy-deep); }
.drop-hint { font-size: 14px; color: var(--vb-gray); margin: 0; }
.drop-formats { font-size: 12px; color: #999; margin: 4px 0 0; }
.upload-error { margin-top: 10px; padding: 10px 14px; background: #fdf1f1; border: 1px solid #f0c4c4; border-radius: 4px; color: #b3261e; font-size: 13px; width: 100%; }

/* === ЛАЙТБОКС === */
.lightbox { position: fixed; inset: 0; background: rgba(0,0,0,0.9); z-index: 1000; display: flex; align-items: center; justify-content: center; }
.lb-content { max-width: 90vw; max-height: 90vh; position: relative; }
.lb-content img { max-width: 90vw; max-height: 85vh; object-fit: contain; border-radius: 4px; user-select: none; }
.lb-counter { position: absolute; bottom: -30px; left: 50%; transform: translateX(-50%); color: rgba(255,255,255,0.7); font-size: 14px; font-weight: 600; }
.lb-close, .lb-prev, .lb-next { position: absolute; background: rgba(255,255,255,0.1); border: none; color: white; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; z-index: 2; }
.lb-close:hover, .lb-prev:hover, .lb-next:hover { background: rgba(255,255,255,0.25); }
.lb-close { top: 20px; right: 20px; width: 48px; height: 48px; border-radius: 50%; font-size: 32px; line-height: 1; }
.lb-prev, .lb-next { top: 50%; transform: translateY(-50%); width: 56px; height: 56px; border-radius: 50%; font-size: 40px; line-height: 1; }
.lb-prev { left: 20px; }
.lb-next { right: 20px; }

@keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
@media (max-width: 960px) { .gallery-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 640px) { .gallery-grid { grid-template-columns: repeat(2, 1fr); } .lb-prev, .lb-next { width: 40px; height: 40px; font-size: 28px; } .lb-prev { left: 8px; } .lb-next { right: 8px; } .lb-close { top: 8px; right: 8px; width: 40px; height: 40px; font-size: 24px; } }
</style>
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { API } from '@/services/api';
import { isNotEmpty, isValidDate, maxLength, minLength } from '@/utils/validators';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const projectId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => !!projectId.value);

const title = ref('');
const description = ref('');
const genre = ref('');
const shootDate = ref('');
const isPrivate = ref(false);
const accessPassword = ref('');
const coverPhotoUrl = ref('');
const errorMsg = ref('');
const isLoading = ref(false);

const coverInput = ref<HTMLInputElement | null>(null);
const isUploadingCover = ref(false);

const touched = ref({
  title: false,
  description: false,
  genre: false,
  shootDate: false,
  accessPassword: false,
});

// ===== Валидация =====
const titleError = computed(() => {
  if (!touched.value.title) return '';
  if (!isNotEmpty(title.value)) return 'Название проекта обязательно';
  if (!minLength(title.value, 3)) return 'Название должно содержать минимум 3 символа';
  if (!maxLength(title.value, 150)) return 'Название не должно превышать 150 символов';
  return '';
});

const descriptionError = computed(() => {
  if (!touched.value.description) return '';
  if (description.value && !maxLength(description.value, 1000)) return 'Описание не должно превышать 1000 символов';
  return '';
});

const genreError = computed(() => {
  if (!touched.value.genre) return '';
  if (genre.value && !maxLength(genre.value, 100)) return 'Жанр не должен превышать 100 символов';
  return '';
});

const shootDateError = computed(() => {
  if (!touched.value.shootDate) return '';
  if (!isNotEmpty(shootDate.value)) return 'Дата съёмки обязательна';
  if (!isValidDate(shootDate.value)) return 'Введите корректную дату';
  return '';
});

const accessPasswordError = computed(() => {
  if (!touched.value.accessPassword) return '';
  if (isPrivate.value) {
    if (!isEditMode.value && !isNotEmpty(accessPassword.value)) return 'Пароль обязателен для приватного проекта';
    if (accessPassword.value && !minLength(accessPassword.value, 4)) return 'Пароль должен содержать минимум 4 символа';
  }
  return '';
});

const isFormValid = computed(() => {
  return (
    isNotEmpty(title.value) &&
    minLength(title.value, 3) &&
    maxLength(title.value, 150) &&
    (!description.value || maxLength(description.value, 1000)) &&
    (!genre.value || maxLength(genre.value, 100)) &&
    isNotEmpty(shootDate.value) &&
    isValidDate(shootDate.value) &&
    (!isPrivate.value || isEditMode.value || isNotEmpty(accessPassword.value)) &&
    (!accessPassword.value || minLength(accessPassword.value, 4))
  );
});

// ===== Кнопка Назад =====
const goBack = () => {
  if (isEditMode.value && projectId.value) {
    router.push(`/project/${projectId.value}`);
  } else {
    router.push(auth.user ? `/profile/${auth.user.id}` : '/');
  }
};

const triggerCoverUpload = () => coverInput.value?.click();

// Обработка ошибки загрузки картинки (если файл удален)
const handleCoverError = () => {
  coverPhotoUrl.value = ''; // Сбрасываем битую ссылку
};

// ===== ЗАГРУЗКА ОБЛОЖКИ =====
const handleCoverUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  if (!projectId.value) {
    alert('Сначала сохраните проект, затем загружайте обложку.');
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert('Файл слишком большой. Максимум 10 МБ.');
    return;
  }

  if (!file.type.startsWith('image/')) {
    alert('Можно загружать только изображения.');
    return;
  }

  isUploadingCover.value = true;
  try {
    const dt = new DataTransfer();
    dt.items.add(file);
    const uploaded = await API.photos.upload(projectId.value, dt.files);
    
    if (uploaded && uploaded.length > 0) {
      coverPhotoUrl.value = uploaded[0].file_path;
    }
  } catch (e: any) {
    alert('Ошибка загрузки обложки: ' + (e.message || 'неизвестная ошибка'));
  } finally {
    isUploadingCover.value = false;
    if (coverInput.value) coverInput.value.value = '';
  }
};

onMounted(async () => {
  if (isEditMode.value && projectId.value) {
    isLoading.value = true;
    try {
      const project = await API.projects.getById(projectId.value);
      if (project) {
        title.value = project.title || '';
        description.value = project.description || '';
        genre.value = project.genre || '';
        shootDate.value = project.shoot_date || '';
        isPrivate.value = !!project.is_private;
        coverPhotoUrl.value = project.cover_photo_url || '';
      }
    } catch (e: any) {
      errorMsg.value = 'Не удалось загрузить проект';
      console.error(e);
    } finally {
      isLoading.value = false;
    }
  }
});

const getProfileId = async () => {
  if (!auth.user) return null;
  try {
    const profiles = await API.profiles.getAll();
    const myProfile = profiles.find((p: any) => p.user_id_FK === auth.user?.id);
    return myProfile ? myProfile.id : null;
  } catch {
    return null;
  }
};

const handleSave = async () => {
  touched.value = {
    title: true,
    description: true,
    genre: true,
    shootDate: true,
    accessPassword: true,
  };

  errorMsg.value = '';

  if (!isFormValid.value) return;

  try {
    if (isEditMode.value && projectId.value) {
      await API.projects.update(projectId.value, {
        title: title.value,
        description: description.value,
        genre: genre.value,
        shoot_date: shootDate.value,
        is_private: isPrivate.value,
        access_password: isPrivate.value && accessPassword.value ? accessPassword.value : undefined,
        cover_photo_url: coverPhotoUrl.value, // Отправится пустая строка, если обложка битая
      });
      router.push(`/project/${projectId.value}`);
    } else {
      const profileId = await getProfileId();
      if (!profileId) {
        errorMsg.value = 'У вас нет профиля фотографа. Сначала создайте его.';
        return;
      }
      await API.projects.create({
        profile_id: profileId,
        title: title.value,
        description: description.value,
        genre: genre.value,
        shoot_date: shootDate.value,
        is_private: isPrivate.value,
        access_password: isPrivate.value ? accessPassword.value : undefined,
        cover_photo_url: coverPhotoUrl.value,
      });
      router.push(`/profile/${auth.user?.id}`);
    }
  } catch (e: any) {
    errorMsg.value = e.message || 'Ошибка сохранения';
  }
};
</script>

<template>
  <div class="create-wrapper">
    <div class="create-card">
      
      <button type="button" class="back-btn" @click="goBack">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Назад
      </button>

      <h1 class="create-title">
        {{ isEditMode ? 'Редактирование фотосессии' : 'Новая фотосессия' }}
      </h1>

      <form @submit.prevent="handleSave" class="create-form" novalidate>
        <!-- Блок загрузки обложки -->
        <div v-if="isEditMode" class="form-group">
          <span class="form-label">Обложка проекта</span>
          <div class="cover-upload">
            <!-- Если есть ссылка, пытаемся показать картинку -->
            <div v-if="coverPhotoUrl" class="cover-preview">
              <img :src="coverPhotoUrl" alt="Обложка" @error="handleCoverError" />
            </div>
            <!-- Если ссылки нет или она сломалась, показываем плейсхолдер -->
            <div v-else class="cover-placeholder">Нет обложки</div>
            
            <input type="file" ref="coverInput" accept="image/*" style="display: none" @change="handleCoverUpload" />
            <button type="button" class="file-btn" @click="triggerCoverUpload" :disabled="isUploadingCover">
              {{ isUploadingCover ? 'Загрузка...' : 'Загрузить обложку' }}
            </button>
            <span class="hint">Рекомендуемый размер: 1920x1080. JPG или PNG.</span>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label required" for="title">Название проекта</label>
          <input
            id="title"
            v-model="title"
            type="text"
            class="vb-input"
            :class="{ 'input-error': titleError }"
            placeholder="Например: Свадьба Марии и Петра"
            @blur="touched.title = true"
          />
          <span v-if="titleError" class="field-error">{{ titleError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="desc">Описание</label>
          <textarea
            id="desc"
            v-model="description"
            class="vb-input textarea"
            :class="{ 'input-error': descriptionError }"
            rows="3"
            placeholder="Коротко о съёмке: место, настроение, детали"
            @blur="touched.description = true"
          ></textarea>
          <span v-if="descriptionError" class="field-error">{{ descriptionError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="genre">Жанр</label>
          <input
            id="genre"
            v-model="genre"
            type="text"
            class="vb-input"
            :class="{ 'input-error': genreError }"
            placeholder="Свадьба, Портрет, Репортаж"
            @blur="touched.genre = true"
          />
          <span v-if="genreError" class="field-error">{{ genreError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label required" for="date">Дата съёмки</label>
          <input
            id="date"
            v-model="shootDate"
            type="date"
            class="vb-input"
            :class="{ 'input-error': shootDateError }"
            @blur="touched.shootDate = true"
          />
          <span v-if="shootDateError" class="field-error">{{ shootDateError }}</span>
        </div>

        <div class="form-group checkbox-group">
          <input type="checkbox" id="private" v-model="isPrivate" class="checkbox" />
          <label for="private" class="checkbox-label">Приватный проект (по паролю)</label>
        </div>

        <div v-if="isPrivate" class="form-group">
          <label class="form-label" for="pass">
            {{ isEditMode ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль доступа' }}
          </label>
          <input
            id="pass"
            v-model="accessPassword"
            type="text"
            class="vb-input"
            :class="{ 'input-error': accessPasswordError }"
            :placeholder="isEditMode ? 'Оставьте пустым, чтобы не менять' : 'Придумайте пароль для проекта'"
            @blur="touched.accessPassword = true"
          />
          <span v-if="accessPasswordError" class="field-error">{{ accessPasswordError }}</span>
        </div>

        <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>

        <button type="submit" class="t-btnflex submit-btn" :disabled="isLoading || !isFormValid">
          {{ isLoading ? 'Загрузка...' : isEditMode ? 'Сохранить изменения' : 'Создать проект' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.create-wrapper {
  display: flex;
  justify-content: center;
  padding: 80px 20px;
  background: var(--vb-bg);
}
.create-card {
  width: 100%;
  max-width: 600px;
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 40px;
  position: relative;
}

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
  margin-bottom: 20px;
  transition: color 0.2s;
}
.back-btn:hover {
  color: var(--vb-burgundy);
}

.create-title {
  margin: 0 0 28px;
  font-size: 28px;
  font-weight: 800;
  text-align: center;
}
.form-group {
  margin-bottom: 18px;
}
.form-label {
  display: block;
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 600;
}
.form-label.required::after {
  content: ' *';
  color: var(--vb-burgundy);
}
.textarea {
  height: auto;
  min-height: 84px;
  padding: 13px 14px;
  resize: vertical;
}
.checkbox-group {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: var(--vb-field);
  border-radius: 4px;
}
.checkbox {
  width: 18px;
  height: 18px;
  accent-color: var(--vb-burgundy);
}
.checkbox-label {
  font-size: 15px;
  font-weight: 500;
}

.input-error {
  border-color: #e53935 !important;
}

.field-error {
  display: block;
  margin-top: 5px;
  font-size: 13px;
  color: #c1121f;
}

.file-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 20px;
  background: #fff;
  border: 1px solid var(--vb-burgundy);
  border-radius: 4px;
  color: var(--vb-burgundy);
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  width: 100%;
}
.file-btn:hover {
  background: var(--vb-burgundy);
  color: #fff;
}
.file-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.cover-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--vb-field);
  border-radius: 4px;
}

.cover-preview {
  width: 100%;
  border-radius: 4px;
  overflow: hidden;
  background: #e4e4e4;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
}

.cover-preview img {
  width: 100%;
  height: auto;
  max-height: 400px;
  object-fit: contain;
  display: block;
}

.cover-placeholder {
  width: 100%;
  aspect-ratio: 16/9;
  background: #e4e4e4;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--vb-gray);
}
.hint {
  font-size: 13px;
  color: var(--vb-gray);
  margin-top: 4px;
  display: block;
  text-align: center;
}

.submit-btn {
  width: 100%;
  margin-top: 10px;
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.error-box {
  margin-bottom: 14px;
  padding: 10px 14px;
  border: 1px solid #f0c4c4;
  background: #fdf1f1;
  border-radius: 4px;
  color: #b3261e;
  font-size: 14px;
}
</style>
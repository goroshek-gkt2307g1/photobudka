<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { API } from '@/services/api';
import { isValidPrice, maxLength } from '@/utils/validators';

const auth = useAuthStore();
const router = useRouter();

const city = ref('');
const genres = ref('');
const priceHour = ref<number | null>(null);
const description = ref('');
const avatarUrl = ref('');
const errorMsg = ref('');
const isLoading = ref(false);

const avatarInput = ref<HTMLInputElement | null>(null);
const isUploadingAvatar = ref(false);

const touched = ref({
  city: false,
  genres: false,
  price: false,
  description: false,
});

// ===== Валидация =====
const cityError = computed(() => {
  if (!touched.value.city) return '';
  if (city.value && !maxLength(city.value, 100)) return 'Город не должен превышать 100 символов';
  return '';
});

const genresError = computed(() => {
  if (!touched.value.genres) return '';
  if (genres.value && !maxLength(genres.value, 200)) return 'Жанры не должны превышать 200 символов';
  return '';
});

const priceError = computed(() => {
  if (!touched.value.price) return '';
  if (priceHour.value !== null && !isValidPrice(priceHour.value)) return 'Цена должна быть положительным числом';
  if (priceHour.value !== null && priceHour.value > 10000000) return 'Цена слишком большая (макс. 10 000 000)';
  return '';
});

const descriptionError = computed(() => {
  if (!touched.value.description) return '';
  if (description.value && !maxLength(description.value, 2000)) return 'Описание не должно превышать 2000 символов';
  return '';
});

const isFormValid = computed(() => {
  return (
    (!city.value || maxLength(city.value, 100)) &&
    (!genres.value || maxLength(genres.value, 200)) &&
    (priceHour.value === null || (isValidPrice(priceHour.value) && priceHour.value <= 10000000)) &&
    (!description.value || maxLength(description.value, 2000))
  );
});

const triggerAvatarUpload = () => avatarInput.value?.click();

// ===== СЖАТИЕ ИЗОБРАЖЕНИЯ (чтобы не было 500 из-за длины строки) =====
const compressImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 150;
        const MAX_HEIGHT = 150;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        // Сжимаем в JPEG с качеством 0.7 (вес будет около 5-10 КБ)
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
};

// ===== ЗАГРУЗКА АВАТАРА =====
const handleAvatarUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    alert('Файл слишком большой. Максимум 5 МБ.');
    if (avatarInput.value) avatarInput.value.value = '';
    return;
  }

  if (!file.type.startsWith('image/')) {
    alert('Можно загружать только изображения.');
    if (avatarInput.value) avatarInput.value.value = '';
    return;
  }

  isUploadingAvatar.value = true;
  try {
    const profiles = await API.profiles.getAll();
    const myProfile = profiles.find((p: any) => p.user_id_FK === auth.user?.id);

    if (myProfile) {
      const projects = await API.projects.getByProfile(myProfile.id);
      if (projects.length > 0) {
        // Если есть проект, грузим на сервер
        const projectId = projects[0].id;
        const dt = new DataTransfer();
        dt.items.add(file);
        const uploaded = await API.photos.upload(projectId, dt.files);

        if (uploaded && uploaded.length > 0) {
          avatarUrl.value = uploaded[0].file_path;
          isUploadingAvatar.value = false;
          if (avatarInput.value) avatarInput.value.value = '';
          return;
        }
      }
    }

    // Если профиля/проекта нет, сжимаем в маленький base64
    const compressedBase64 = await compressImage(file);
    avatarUrl.value = compressedBase64;
    
  } catch (e: any) {
    console.warn('Ошибка загрузки, пробуем сжать в base64:', e);
    try {
      const compressedBase64 = await compressImage(file);
      avatarUrl.value = compressedBase64;
    } catch (compressErr) {
      alert('Ошибка при обработке аватара.');
    }
  } finally {
    isUploadingAvatar.value = false;
    if (avatarInput.value) avatarInput.value.value = '';
  }
};

onMounted(async () => {
  if (!auth.user) return;
  try {
    const profiles = await API.profiles.getAll();
    const myProfile = profiles.find((p: any) => p.user_id_FK === auth.user?.id);
    if (myProfile) {
      city.value = myProfile.city || '';
      genres.value = myProfile.genres || '';
      priceHour.value = myProfile.price_hour || null;
      description.value = myProfile.description || '';
      avatarUrl.value = myProfile.avatar_url || '';
    }
  } catch (e) {
    console.error(e);
  }
});

const handleSave = async () => {
  touched.value = {
    city: true,
    genres: true,
    price: true,
    description: true,
  };

  errorMsg.value = '';

  if (!isFormValid.value) return;

  isLoading.value = true;

  if (!auth.user) {
    isLoading.value = false;
    return;
  }

  try {
    const profiles = await API.profiles.getAll();
    const myProfile = profiles.find((p: any) => p.user_id_FK === auth.user?.id);

    const payload = {
      city: city.value,
      genres: genres.value,
      price_hour: Math.min(priceHour.value || 0, 10000000), // Ограничиваем на всякий случай
      description: description.value,
      avatar_url: avatarUrl.value,
    };

    if (myProfile) {
      await API.profiles.update(myProfile.id, payload);
    } else {
      await API.profiles.create(payload);
    }
    if (auth.isPhotographer) {
      router.push(`/profile/${auth.user.id}`);
    } else {
      router.push('/dashboard');
    }
  } catch (e: any) {
    errorMsg.value = e.message || 'Ошибка сохранения';
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <div class="edit-wrapper">
    <div class="edit-card">
      <h1 class="edit-title">Настройка профиля</h1>

      <form @submit.prevent="handleSave" class="edit-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="city">Город</label>
          <input
            id="city"
            v-model="city"
            type="text"
            class="vb-input"
            :class="{ 'input-error': cityError }"
            placeholder="Москва"
            @blur="touched.city = true"
          />
          <span v-if="cityError" class="field-error">{{ cityError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="genres">Жанры</label>
          <input
            id="genres"
            v-model="genres"
            type="text"
            class="vb-input"
            :class="{ 'input-error': genresError }"
            placeholder="Свадьба, Портрет, Репортаж"
            @blur="touched.genres = true"
          />
          <span class="hint">Перечислите через запятую</span>
          <span v-if="genresError" class="field-error">{{ genresError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="price">Цена за час</label>
          <input
            id="price"
            v-model="priceHour"
            type="number"
            class="vb-input"
            :class="{ 'input-error': priceError }"
            placeholder="3500"
            min="0"
            @blur="touched.price = true"
          />
          <span class="hint">Укажите сумму в рублях</span>
          <span v-if="priceError" class="field-error">{{ priceError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="desc">Описание</label>
          <textarea
            id="desc"
            v-model="description"
            class="vb-input textarea"
            :class="{ 'input-error': descriptionError }"
            rows="4"
            placeholder="Расскажите о себе, своём подходе и опыте съёмок..."
            @blur="touched.description = true"
          ></textarea>
          <span v-if="descriptionError" class="field-error">{{ descriptionError }}</span>
        </div>

        <!-- Блок аватара -->
        <div class="form-group">
          <span class="form-label">Аватар</span>
          <div class="avatar-upload">
            <div v-if="avatarUrl" class="avatar-preview">
              <img :src="avatarUrl" alt="Аватар" />
            </div>
            <div v-else class="avatar-placeholder"></div>

            <div class="avatar-actions">
              <input type="file" ref="avatarInput" accept="image/*" style="display: none" @change="handleAvatarUpload" />
              <button type="button" class="file-btn" @click="triggerAvatarUpload" :disabled="isUploadingAvatar">
                {{ isUploadingAvatar ? 'Загрузка...' : 'Загрузить аватар' }}
              </button>
              <span class="hint">JPG или PNG, до 5 МБ</span>
            </div>
          </div>
        </div>

        <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>

        <button type="submit" class="t-btnflex submit-btn" :disabled="isLoading || !isFormValid">
          {{ isLoading ? 'Сохранение...' : 'Сохранить профиль' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.edit-wrapper {
  display: flex;
  justify-content: center;
  padding: 80px 20px;
  background: var(--vb-bg);
  min-height: calc(100vh - 80px);
}
.edit-card {
  width: 100%;
  max-width: 600px;
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 40px;
}
.edit-title {
  margin: 0 0 28px;
  font-size: 28px;
  font-weight: 800;
  text-align: center;
  letter-spacing: -0.02em;
}
.form-group {
  margin-bottom: 18px;
}
.form-label {
  display: block;
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 600;
  color: var(--vb-black);
}
.hint {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: var(--vb-gray);
}
.textarea {
  height: auto;
  min-height: 110px;
  padding: 13px 14px;
  resize: vertical;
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

.avatar-upload {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--vb-field);
  border-radius: 4px;
}
.avatar-preview {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  overflow: hidden;
  flex: none;
  background: #e4e4e4;
}
.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.avatar-placeholder {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #e4e4e4;
  flex: none;
}
.avatar-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.file-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  background: #fff;
  border: 1px solid var(--vb-burgundy);
  border-radius: 4px;
  color: var(--vb-burgundy);
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}
.file-btn:hover {
  background: var(--vb-burgundy);
  color: #fff;
}
.file-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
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
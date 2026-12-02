<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { API } from '@/services/api';
import { useAuthStore } from '@/stores/auth';
import { isValidPhoneOrEmail, isValidDate, isNotEmpty, minLength, maxLength } from '@/utils/validators';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const photographerId = Number(route.params.id);

const profile = ref<any>(null);
const loading = ref(true);
const error = ref('');

const name = ref(auth.user?.name || '');
const contact = ref(auth.user?.email || '');
const desiredDate = ref('');
const genre = ref('');
const comment = ref('');
const isSending = ref(false);

const touched = ref({
  name: false,
  contact: false,
  desiredDate: false,
  genre: false,
  comment: false,
});

// ===== Валидация =====
const nameError = computed(() => {
  if (!touched.value.name) return '';
  if (!isNotEmpty(name.value)) return 'Имя обязательно';
  if (!minLength(name.value, 2)) return 'Имя должно содержать минимум 2 символа';
  return '';
});

const desiredDateError = computed(() => {
  if (!touched.value.desiredDate) return '';
  if (desiredDate.value && !isValidDate(desiredDate.value)) return 'Введите корректную дату';
  return '';
});

const genreError = computed(() => {
  if (!touched.value.genre) return '';
  if (genre.value && !maxLength(genre.value, 100)) return 'Жанр не должен превышать 100 символов';
  return '';
});

const commentError = computed(() => {
  if (!touched.value.comment) return '';
  if (comment.value && !maxLength(comment.value, 1000)) return 'Комментарий не должен превышать 1000 символов';
  return '';
});

const isFormValid = computed(() => {
  return (
    isNotEmpty(name.value) &&
    minLength(name.value, 2) &&
    isNotEmpty(contact.value) &&
    (!desiredDate.value || isValidDate(desiredDate.value)) &&
    (!genre.value || maxLength(genre.value, 100)) &&
    (!comment.value || maxLength(comment.value, 1000))
  );
});

onMounted(async () => {
  try {
    const allProfiles = await API.profiles.getAll();
    profile.value = allProfiles.find((p: any) => p.user_id_FK === photographerId);
    if (!profile.value) error.value = 'Фотограф не найден';
  } finally {
    loading.value = false;
  }
});

async function submitRequest() {
  touched.value = {
    name: true,
    contact: true,
    desiredDate: true,
    genre: true,
    comment: true,
  };

  error.value = '';

  if (!isFormValid.value) return;

  isSending.value = true;
  try {
    await API.requests.create({
      photographer_id: profile.value.id,
      name: name.value,
      contact: contact.value,
      desired_date: desiredDate.value,
      genre: genre.value,
      comment: comment.value,
    });
    alert('Заявка отправлена!');
    if (auth.isPhotographer) {
      router.push(`/profile/${auth.user?.id}`);
    } else {
      router.push('/dashboard');
    }
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    isSending.value = false;
  }
}
</script>

<template>
  <div class="request-wrapper">
    <div v-if="loading" class="status">Загрузка...</div>
    <div v-else-if="error || !profile" class="status error">{{ error || 'Фотограф не найден' }}</div>

    <div v-else class="request-card">
      <div class="request-header">
        <h1 class="request-title">Оставить заявку</h1>
        <p class="request-subtitle">
          Вы оставляете заявку для <strong>{{ profile.photographer_name }}</strong>
        </p>
      </div>

      <form @submit.prevent="submitRequest" class="request-form" novalidate>
        <!-- В файле RequestView.vue -->
        <div class="form-group">
          <label class="form-label" for="name">Ваше имя</label>
          <!-- Меняем readonly на disabled -->
          <input
            id="name"
            v-model="name"
            type="text"
            class="vb-input disabled-input"
            :class="{ 'input-error': nameError }"
            disabled
          />
          <span v-if="nameError" class="field-error">{{ nameError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="contact">Контакт</label>
          <input
            id="contact"
            v-model="contact"
            type="text"
            class="vb-input"
            @blur="touched.contact = true"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="date">Желаемая дата</label>
          <input
            id="date"
            v-model="desiredDate"
            type="date"
            class="vb-input"
            :class="{ 'input-error': desiredDateError }"
            @blur="touched.desiredDate = true"
          />
          <span v-if="desiredDateError" class="field-error">{{ desiredDateError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="genre">Жанр съемки</label>
          <input
            id="genre"
            v-model="genre"
            type="text"
            class="vb-input"
            :class="{ 'input-error': genreError }"
            placeholder="Свадьба, портрет..."
            @blur="touched.genre = true"
          />
          <span v-if="genreError" class="field-error">{{ genreError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="comment">Комментарий</label>
          <textarea
            id="comment"
            v-model="comment"
            class="vb-input textarea"
            :class="{ 'input-error': commentError }"
            rows="4"
            placeholder="Расскажите о задаче: место, количество гостей, пожелания"
            @blur="touched.comment = true"
          ></textarea>
          <span v-if="commentError" class="field-error">{{ commentError }}</span>
        </div>

        <button type="submit" class="t-btnflex submit-btn" :disabled="isSending || !isFormValid">
          {{ isSending ? 'Отправка...' : 'Отправить заявку' }}
        </button>

        <p class="form-footnote">Нажимая кнопку, вы соглашаетесь с правилами сервиса</p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.request-wrapper {
  background: var(--vb-bg);
  min-height: calc(100vh - 80px);
  padding: 80px 20px;
  display: flex;
  justify-content: center;
}
/* В блоке <style scoped> */
.disabled-input {
  background-color: #f0f0f0 !important;
  color: #888;
  cursor: not-allowed;
  pointer-events: none; /* Полностью отключает любые клики */
}
.request-card {
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 40px;
  width: 100%;
  max-width: 600px;
  align-self: flex-start;
}
.request-header {
  text-align: center;
  margin-bottom: 32px;
}
.request-title {
  font-size: 28px;
  font-weight: 800;
  margin: 0 0 8px;
  color: var(--vb-black);
  letter-spacing: -0.02em;
}
.request-subtitle {
  font-size: 16px;
  color: var(--vb-gray);
  margin: 0;
  line-height: 1.55;
}
.request-subtitle strong {
  color: var(--vb-burgundy);
}
.request-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.form-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--vb-black);
}
.textarea {
  height: auto;
  min-height: 96px;
  padding: 13px 14px;
  resize: vertical;
}

.input-error {
  border-color: #e53935 !important;
}

.field-error {
  font-size: 13px;
  color: #c1121f;
}

.submit-btn {
  width: 100%;
  margin-top: 8px;
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.form-footnote {
  margin: 16px 0 0;
  font-size: 13px;
  color: var(--vb-gray);
  text-align: center;
}
.status {
  text-align: center;
  padding: 100px;
  font-size: 18px;
  color: var(--vb-gray);
}
.status.error {
  color: #c1121f;
}
</style>
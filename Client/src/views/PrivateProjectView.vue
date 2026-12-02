<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { API } from '@/services/api';
import { isNotEmpty } from '@/utils/validators';

const route = useRoute();
const router = useRouter();

const password = ref('');
const errorMsg = ref('');
const isLoading = ref(false);
const touched = ref(false);

const passwordError = computed(() => {
  if (!touched.value) return '';
  if (!isNotEmpty(password.value)) return 'Введите пароль';
  return '';
});

const isFormValid = computed(() => isNotEmpty(password.value));

const handleSubmit = async () => {
  touched.value = true;
  errorMsg.value = '';
  if (!isFormValid.value) return;

  isLoading.value = true;
  try {
    const projectId = Number(route.params.id);
    // Отправляем пароль на сервер для проверки
    await API.projects.accessPrivate(projectId, password.value);
    
    // При успехе перекидываем на этот же проект, но с флагом доступа
    // (В реальном приложении сервер должен вернуть токен доступа или сетку фото)
    router.push(`/project/${projectId}?access=granted`);
  } catch (e: any) {
    errorMsg.value = e.message || 'Неверный пароль';
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <div class="private-wrapper">
    <div class="private-card">
      <div class="icon-circle">
        <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      </div>

      <h1 class="title">Приватный проект</h1>
      <p class="subtitle">Введите пароль, который вам дал фотограф</p>

      <form @submit.prevent="handleSubmit" class="private-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="pass">Пароль</label>
          <input
            id="pass"
            v-model="password"
            type="password"
            class="vb-input"
            :class="{ 'input-error': passwordError }"
            placeholder="Введите пароль"
            @blur="touched = true"
          />
          <span v-if="passwordError" class="field-error">{{ passwordError }}</span>
        </div>

        <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>

        <button type="submit" class="t-btnflex submit-btn" :disabled="isLoading || !isFormValid">
          {{ isLoading ? 'Проверка...' : 'Открыть' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.private-wrapper {
  display: flex;
  justify-content: center;
  padding: 80px 20px;
  background: var(--vb-bg);
  min-height: calc(100vh - 80px);
}
.private-card {
  width: 100%;
  max-width: 460px;
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 8px;
  padding: 50px 40px;
  text-align: center;
  align-self: flex-start;
}
.icon-circle {
  width: 64px;
  height: 64px;
  background: var(--vb-burgundy);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 24px;
}
.icon-circle svg {
  width: 28px;
  height: 28px;
}
.title {
  margin: 0 0 12px;
  font-size: 24px;
  font-weight: 800;
  color: var(--vb-black);
}
.subtitle {
  margin: 0 0 32px;
  font-size: 15px;
  color: var(--vb-gray);
  line-height: 1.5;
}
.form-group {
  text-align: left;
  margin-bottom: 20px;
}
.form-label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--vb-black);
}
.input-error {
  border-color: #e53935 !important;
}
.field-error {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: #c1121f;
}
.submit-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.error-box {
  text-align: left;
  margin-bottom: 14px;
  padding: 10px 14px;
  border: 1px solid #f0c4c4;
  background: #fdf1f1;
  border-radius: 4px;
  color: #b3261e;
  font-size: 14px;
}
</style>
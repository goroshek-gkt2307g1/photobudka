<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { isValidEmail, isNotEmpty } from '@/utils/validators';

const auth = useAuthStore();
const router = useRouter();

const email = ref('');
const password = ref('');
const errorMsg = ref('');
const touched = ref({ email: false, password: false });

const emailError = computed(() => {
  if (!touched.value.email) return '';
  if (!isNotEmpty(email.value)) return 'Email обязателен';
  if (!isValidEmail(email.value)) return 'Введите корректный email';
  return '';
});

const passwordError = computed(() => {
  if (!touched.value.password) return '';
  if (!isNotEmpty(password.value)) return 'Пароль обязателен';
  return '';
});

const isFormValid = computed(() => {
  return isNotEmpty(email.value) && isValidEmail(email.value) && isNotEmpty(password.value);
});

const handleLogin = async () => {
  touched.value.email = true;
  touched.value.password = true;
  errorMsg.value = '';

  if (!isFormValid.value) return;

  try {
    await auth.login(email.value, password.value);
    router.push('/dashboard');
  } catch (e: any) {
    errorMsg.value = e.message || 'Ошибка входа';
  }
};
</script>

<template>
  <div class="auth-wrapper">
    <div class="auth-card">
      <h1 class="auth-title">Вход в систему</h1>

      <form @submit.prevent="handleLogin" class="auth-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="email">Email</label>
          <input
            id="email"
            v-model="email"
            type="email"
            class="vb-input"
            :class="{ 'input-error': emailError }"
            placeholder="you@example.com"
            @blur="touched.email = true"
          />
          <span v-if="emailError" class="field-error">{{ emailError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="password">Пароль</label>
          <input
            id="password"
            v-model="password"
            type="password"
            class="vb-input"
            :class="{ 'input-error': passwordError }"
            placeholder="••••••••"
            @blur="touched.password = true"
          />
          <span v-if="passwordError" class="field-error">{{ passwordError }}</span>
        </div>

        <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>

        <button type="submit" class="t-btnflex submit-btn" :disabled="!isFormValid">
          Войти
        </button>
      </form>

      <p class="auth-switch">
        Нет аккаунта? <RouterLink to="/register" class="switch-link">Зарегистрироваться</RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-wrapper {
  display: flex;
  justify-content: center;
  padding: 80px 20px;
  background: var(--vb-bg);
  min-height: calc(100vh - 80px);
}

.auth-card {
  width: 100%;
  max-width: 400px;
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 40px 36px;
  align-self: flex-start;
}

.auth-title {
  margin: 0 0 26px;
  font-size: 28px;
  font-weight: 800;
  text-align: center;
}

.form-group {
  margin-bottom: 16px;
}

.form-label {
  display: block;
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 600;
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

.submit-btn {
  width: 100%;
  margin-top: 8px;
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

.auth-switch {
  margin-top: 22px;
  text-align: center;
  font-size: 14px;
  color: var(--vb-gray);
}

.switch-link {
  color: var(--vb-gray);
  font-weight: 600;
  text-decoration: none;
}

.switch-link:hover {
  color: var(--vb-burgundy);
  border-bottom: 1px solid var(--vb-burgundy);
}
</style>
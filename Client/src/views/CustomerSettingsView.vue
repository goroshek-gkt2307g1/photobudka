<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { API } from '@/services/api';
import { minLength, isNotEmpty } from '@/utils/validators';

const auth = useAuthStore();
const router = useRouter();

// ===== Данные профиля =====
// Имя и Email только для чтения (readonly)
const name = ref('');
const email = ref('');

// ===== Данные пароля =====
const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const passwordError = ref('');
const passwordSuccess = ref('');
const isPasswordLoading = ref(false);

// ===== Валидация пароля =====
const touchedPasswords = ref({ current: false, new: false, confirm: false });

const currentPasswordError = computed(() => {
  if (!touchedPasswords.value.current) return '';
  if (!isNotEmpty(currentPassword.value)) return 'Введите текущий пароль';
  return '';
});

const newPasswordError = computed(() => {
  if (!touchedPasswords.value.new) return '';
  if (!isNotEmpty(newPassword.value)) return 'Введите новый пароль';
  if (!minLength(newPassword.value, 8)) return 'Пароль должен содержать минимум 8 символов';
  if (newPassword.value === currentPassword.value) return 'Новый пароль не должен совпадать с текущим';
  return '';
});

const confirmPasswordError = computed(() => {
  if (!touchedPasswords.value.confirm) return '';
  if (!isNotEmpty(confirmPassword.value)) return 'Повторите новый пароль';
  if (confirmPassword.value !== newPassword.value) return 'Пароли не совпадают';
  return '';
});

const isPasswordFormValid = computed(() => {
  return (
    isNotEmpty(currentPassword.value) &&
    isNotEmpty(newPassword.value) &&
    minLength(newPassword.value, 8) &&
    newPassword.value !== currentPassword.value &&
    confirmPassword.value === newPassword.value
  );
});

onMounted(() => {
  if (auth.user) {
    name.value = auth.user.name;
    email.value = auth.user.email;
  }
});

// ===== Смена пароля =====
const handleSavePassword = async () => {
  touchedPasswords.value = { current: true, new: true, confirm: true };
  passwordError.value = '';
  passwordSuccess.value = '';
  if (!isPasswordFormValid.value) return;
  
  isPasswordLoading.value = true;
  
  if (!auth.user) {
    passwordError.value = 'Пользователь не авторизован';
    isPasswordLoading.value = false;
    return;
  }
  
  try {
    await API.users.updatePassword(auth.user.id, {
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    });
    passwordSuccess.value = 'Пароль успешно изменен!';
    currentPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
    touchedPasswords.value = { current: false, new: false, confirm: false };
  } catch (e: any) {
    passwordError.value = e.message || 'Ошибка смены пароля';
  } finally {
    isPasswordLoading.value = false;
  }
};

// ===== Навигация =====
const goBack = () => {
  router.push('/dashboard');
};
</script>

<template>
  <div class="settings-wrapper">
    <div class="settings-card">
      
      <!-- Стрелочка Назад в левом верхнем углу -->
      <button type="button" class="back-arrow-btn" @click="goBack" title="Назад в кабинет">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
      </button>

      <h1 class="settings-title">Настройки аккаунта</h1>

      <!-- Блок с именем и email (только для чтения) -->
      <div class="readonly-info">
        <div class="form-group">
          <label class="form-label">Имя</label>
          <!-- Добавлен disabled и readonly-input -->
          <input type="text" :value="name" class="vb-input readonly-input" disabled />
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <!-- Добавлен disabled и readonly-input -->
          <input type="email" :value="email" class="vb-input readonly-input" disabled />
        </div>
        <p class="hint">Для изменения имени или почты обратитесь в поддержку.</p>
      </div>

      <div class="divider"></div>

      <!-- Блок смены пароля -->
      <h2 class="section-title">Смена пароля</h2>
      
      <form @submit.prevent="handleSavePassword" class="settings-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="currentPass">Текущий пароль</label>
          <input 
            id="currentPass" 
            v-model="currentPassword" 
            type="password" 
            class="vb-input" 
            :class="{ 'input-error': currentPasswordError }" 
            @blur="touchedPasswords.current = true" 
          />
          <span v-if="currentPasswordError" class="field-error">{{ currentPasswordError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="newPass">Новый пароль</label>
          <input 
            id="newPass" 
            v-model="newPassword" 
            type="password" 
            class="vb-input" 
            :class="{ 'input-error': newPasswordError }" 
            @blur="touchedPasswords.new = true" 
          />
          <span v-if="newPasswordError" class="field-error">{{ newPasswordError }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="confirmPass">Повторите новый пароль</label>
          <input 
            id="confirmPass" 
            v-model="confirmPassword" 
            type="password" 
            class="vb-input" 
            :class="{ 'input-error': confirmPasswordError }" 
            @blur="touchedPasswords.confirm = true" 
          />
          <span v-if="confirmPasswordError" class="field-error">{{ confirmPasswordError }}</span>
        </div>

        <div v-if="passwordError" class="error-box">{{ passwordError }}</div>
        <div v-if="passwordSuccess" class="success-box">{{ passwordSuccess }}</div>

        <!-- Кнопки в самом низу -->
        <div class="actions">
          <button type="button" class="t-btnflex cancel-btn" @click="goBack">
            Назад
          </button>
          <button type="submit" class="t-btnflex submit-btn" :disabled="isPasswordLoading || !isPasswordFormValid">
            {{ isPasswordLoading ? 'Смена пароля...' : 'Изменить пароль' }}
          </button>
        </div>
      </form>

    </div>
  </div>
</template>

<style scoped>
.settings-wrapper {
  display: flex;
  justify-content: center;
  padding: 40px 20px;
  background: var(--vb-bg);
  min-height: calc(100vh - 80px);
}

.settings-card {
  width: 100%;
  max-width: 600px;
  background: #fff;
  border: 1px solid var(--vb-line);
  border-radius: 6px;
  padding: 40px;
  position: relative;
}

/* Стрелочка Назад в левом верхнем углу */
.back-arrow-btn {
  position: absolute;
  top: 24px;
  left: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #fafafa;
  border: 1px solid var(--vb-line);
  color: var(--vb-gray);
  cursor: pointer;
  transition: all 0.2s;
}
.back-arrow-btn:hover {
  background: var(--vb-burgundy);
  color: #fff;
  border-color: var(--vb-burgundy);
}

.settings-title {
  margin: 0 0 28px;
  font-size: 28px;
  font-weight: 800;
  text-align: center;
}

.section-title {
  margin: 0 0 20px;
  font-size: 20px;
  font-weight: 800;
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

/* Стиль для readonly полей */
.readonly-input {
  background-color: #f4f4f4 !important;
  color: #777 !important;
  cursor: not-allowed;
  border-color: #ddd !important;
}

.hint {
  font-size: 13px;
  color: var(--vb-gray);
  margin-top: 4px;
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

.divider {
  height: 1px;
  background: var(--vb-line);
  margin: 30px 0;
}

.actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.cancel-btn {
  background: #fff;
  color: var(--vb-black);
  border: 1px solid var(--vb-line);
  flex: 1;
}

.cancel-btn:hover {
  background: #f0f0f0;
}

.submit-btn {
  flex: 1;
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

.success-box {
  margin-bottom: 14px;
  padding: 10px 14px;
  border: 1px solid #cfe9d9;
  background: #eefaf3;
  border-radius: 4px;
  color: #0d6b3f;
  font-size: 14px;
}
</style>
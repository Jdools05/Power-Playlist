
<script setup lang="ts">
import { useAuthStore } from '../stores/authStore';
import { API_BASE_URL } from '../config';

const authStore = useAuthStore();

function login() {
  window.location.href = `${API_BASE_URL}/auth/google`;
}

async function logout() {
  await authStore.logout();
}
</script>

<template>
  <div class="settings-page">
    <h2>Settings</h2>
    <div v-if="authStore.isAuthenticated && authStore.user" class="user-profile">
      <img v-if="authStore.user.avatarUrl" :src="authStore.user.avatarUrl" alt="User avatar" class="avatar">
      <div>
        <p><strong>Name:</strong> {{ authStore.user.name }}</p>
        <p><strong>Email:</strong> {{ authStore.user.email }}</p>
      </div>
      <button @click="logout" class="btn btn-secondary">Logout</button>
    </div>
    <div v-else>
      <p>You are not signed in.</p>
      <button @click="login" class="btn btn-primary">Login with Google</button>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  padding: 1rem;
}
.user-profile {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.avatar {
  width: 50px;
  height: 50px;
  border-radius: 50%;
}
.btn {
  padding: 0.75rem 1.25rem;
  border: none;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.1s;
}
.btn-primary {
  background: #3498db;
  color: white;
}
.btn-secondary {
  background: #e9ecef;
  color: #495057;
}
</style>

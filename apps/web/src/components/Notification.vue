<template>
  <div v-if="isVisible" :class="['notification', type]">
    {{ message }}
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useNotificationsStore } from '../stores/notificationsStore';

const notificationsStore = useNotificationsStore();
const { message, type, isVisible } = storeToRefs(notificationsStore);
</script>

<style scoped>
.notification {
  position: fixed;
  top: 20px;
  right: 20px;
  padding: 1rem;
  border-radius: 8px;
  color: white;
  font-weight: 500;
  z-index: 1000;
  transition: opacity 0.5s;
}

.notification.success {
  background-color: #4CAF50;
}

.notification.error {
  background-color: #f44336;
}
</style>

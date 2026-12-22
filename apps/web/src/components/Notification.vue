<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useNotificationsStore } from '../stores/notificationsStore';

const notificationsStore = useNotificationsStore();
const { message, type, isVisible } = storeToRefs(notificationsStore);
</script>

<template>
  <transition name="toast-slide">
    <div
      v-if="isVisible"
      :class="['notification', type]"
      role="status"
      aria-live="polite"
    >
      <span class="notification-dot" aria-hidden="true"></span>
      <span>{{ message }}</span>
    </div>
  </transition>
</template>

<style scoped>
.notification {
  position: fixed;
  top: calc(var(--nav-height) + 12px);
  right: 1rem;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  max-width: calc(100vw - 2rem);
  padding: 0.7rem 1rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-surface);
  color: var(--color-heading);
  font-size: 0.875rem;
  font-weight: 500;
  box-shadow: var(--shadow-float);
  z-index: 1400;
}

.notification-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.notification.success {
  border-color: var(--color-success);
}

.notification.success .notification-dot {
  background-color: var(--color-success);
}

.notification.error {
  border-color: var(--color-error);
}

.notification.error .notification-dot {
  background-color: var(--color-error);
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.toast-slide-enter-from,
.toast-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>

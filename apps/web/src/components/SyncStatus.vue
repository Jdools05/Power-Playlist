<script setup lang="ts">
import { computed } from 'vue';
import { useSyncStatusStore } from '../stores/syncStatusStore';
import { useAuthStore } from '../stores/authStore';
import AppIcon from './AppIcon.vue';

const syncStatusStore = useSyncStatusStore();
const authStore = useAuthStore();

const statusText = computed(() => {
  switch (syncStatusStore.status) {
    case 'syncing':
      return 'Syncing';
    case 'success':
      return 'Synced';
    case 'error':
      return syncStatusStore.errorMessage || 'Sync error';
    default:
      return 'Synced';
  }
});

const statusClass = computed(() => `sync-status sync-status--${syncStatusStore.status}`);
</script>

<template>
  <button
    v-if="authStore.isAuthenticated"
    type="button"
    :class="statusClass"
    :disabled="syncStatusStore.status !== 'error'"
    @click="syncStatusStore.clearError"
  >
    <AppIcon
      v-if="syncStatusStore.status === 'syncing'"
      name="refresh"
      :size="14"
      class="sync-spin"
    />
    <span v-else class="sync-dot" aria-hidden="true"></span>
    <span>{{ statusText }}</span>
  </button>
</template>

<style scoped>
.sync-status {
  position: fixed;
  bottom: calc(var(--footer-height) + 0.75rem);
  left: 1rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.7rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-text-light);
  box-shadow: var(--shadow-float);
  cursor: default;
  z-index: 60;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.sync-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: var(--color-success);
}

.sync-status--syncing {
  border-color: var(--color-primary-border);
  color: var(--color-primary);
}

.sync-status--error {
  border-color: var(--color-error-border);
  color: var(--color-error);
  cursor: pointer;
}

.sync-status--error .sync-dot {
  background-color: var(--color-error);
}

.sync-status--error:hover {
  background-color: var(--color-error-soft);
}

.sync-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 768px) {
  .sync-status {
    bottom: calc(var(--bottom-nav-height) + 38px + 0.75rem + env(safe-area-inset-bottom, 0px));
    left: 0.75rem;
    font-size: 0.75rem;
    padding: 0.35rem 0.6rem;
  }
}
</style>

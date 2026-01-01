<script setup lang="ts">
import { computed } from 'vue';
import { useSyncStatusStore } from '../stores/syncStatusStore';
import { useAuthStore } from '../stores/authStore';

const syncStatusStore = useSyncStatusStore();
const authStore = useAuthStore();

const statusIcon = computed(() => {
  switch (syncStatusStore.status) {
    case 'syncing':
      return '⟳';
    case 'success':
      return '✓';
    case 'error':
      return '✗';
    default:
      return '✓';
  }
});

const statusText = computed(() => {
  switch (syncStatusStore.status) {
    case 'syncing':
      return 'Syncing...';
    case 'success':
      return 'Up to date';
    case 'error':
      return syncStatusStore.errorMessage || 'Sync error';
    default:
      return 'Up to date';
  }
});

const statusClass = computed(() => {
  return `sync-status sync-status--${syncStatusStore.status}`;
});
</script>

<template>
  <div v-if="authStore.isAuthenticated" :class="statusClass" @click="syncStatusStore.clearError">
    <span class="sync-status__icon">{{ statusIcon }}</span>
    <span class="sync-status__text">{{ statusText }}</span>
  </div>
</template>

<style scoped>
.sync-status {
  position: fixed;
  bottom: 4rem;
  right: 1rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.85rem;
  color: var(--color-text-light);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
  cursor: default;
  z-index: 100;
}

.sync-status__icon {
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sync-status__text {
  white-space: nowrap;
}

/* Syncing state */
.sync-status--syncing {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.sync-status--syncing .sync-status__icon {
  animation: spin 1s linear infinite;
}

/* Success state */
.sync-status--success {
  border-color: #27ae60;
  color: #27ae60;
}

/* Error state */
.sync-status--error {
  border-color: #e74c3c;
  color: #e74c3c;
  cursor: pointer;
}

.sync-status--error:hover {
  background: rgba(231, 76, 60, 0.1);
}

/* Idle state - same as success but more subtle */
.sync-status--idle {
  opacity: 0.7;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* Mobile responsiveness */
@media (max-width: 600px) {
  .sync-status {
    bottom: 3.5rem;
    right: 0.5rem;
    font-size: 0.8rem;
    padding: 0.4rem 0.6rem;
  }
}
</style>

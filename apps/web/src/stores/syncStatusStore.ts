import { defineStore } from 'pinia';
import { ref } from 'vue';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

export const useSyncStatusStore = defineStore('syncStatus', () => {
  const status = ref<SyncStatus>('idle');
  const errorMessage = ref<string | null>(null);
  const activeRequests = ref(0);

  function startSync() {
    activeRequests.value++;
    status.value = 'syncing';
    errorMessage.value = null;
  }

  function endSync(success: boolean = true, error: string | null = null) {
    activeRequests.value = Math.max(0, activeRequests.value - 1);
    
    if (activeRequests.value === 0) {
      if (!success) {
        status.value = 'error';
        errorMessage.value = error;
      } else {
        status.value = 'success';
        errorMessage.value = null;
        
        // Reset to idle after 2 seconds
        setTimeout(() => {
          if (status.value === 'success') {
            status.value = 'idle';
          }
        }, 2000);
      }
    }
  }

  function clearError() {
    errorMessage.value = null;
    if (activeRequests.value === 0) {
      status.value = 'idle';
    }
  }

  return {
    status,
    errorMessage,
    activeRequests,
    startSync,
    endSync,
    clearError,
  };
});

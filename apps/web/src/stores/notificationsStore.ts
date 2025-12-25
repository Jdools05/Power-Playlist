import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useNotificationsStore = defineStore('notifications', () => {
  const message = ref('');
  const type = ref<'success' | 'error' | ''>('');
  const isVisible = ref(false);

  function showNotification(newMessage: string, newType: 'success' | 'error') {
    message.value = newMessage;
    type.value = newType;
    isVisible.value = true;

    setTimeout(() => {
      isVisible.value = false;
    }, 3000);
  }

  return {
    message,
    type,
    isVisible,
    showNotification,
  };
});

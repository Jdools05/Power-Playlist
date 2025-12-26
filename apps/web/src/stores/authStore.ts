
import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { User } from '@power-playlist/shared';
import { API_BASE_URL } from '../config';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const isAuthenticated = ref(false);

  async function fetchUser() {
    try {
      const response = await fetch(`${API_BASE_URL}/me`, {
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (response.ok) {
        const userData: User = await response.json(); // Cast to User type
        user.value = userData;
        isAuthenticated.value = true;

      } else {
        user.value = null;
        isAuthenticated.value = false;
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
      user.value = null;
      isAuthenticated.value = false;
    }
  }

  async function logout() {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        user.value = null;
        isAuthenticated.value = false;
        // Redirect to home page after successful logout
        window.location.href = '/';
      } else {
        console.error('Logout failed:', response.statusText);
      }
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  }

  return {
    user,
    isAuthenticated,
    fetchUser,
    logout,
  };
});

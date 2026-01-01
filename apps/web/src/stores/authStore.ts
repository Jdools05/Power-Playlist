import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { User } from '@power-playlist/shared';
import { API_BASE_URL } from '../config';
import { useSongsStore } from './songsStore';
import { usePlaylistsStore } from './playlistsStore';
import { useClassesStore } from './classesStore';
import { useTagsStore } from './tagsStore';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const isAuthenticated = ref(false);

  async function syncAndFetchData() {
    const songsStore = useSongsStore();
    const playlistsStore = usePlaylistsStore();
    const classesStore = useClassesStore();
    const tagsStore = useTagsStore();

    // Sync local data with the server
    const payload = {
      songs: songsStore.songs,
      playlists: playlistsStore.playlists,
      classes: classesStore.classes,
      tags: tagsStore.tags,
      choreographies: songsStore.choreographies,
    };

    try {
      await fetch(`${API_BASE_URL}/api/v1/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Credentials': 'include',
        },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      console.error('Failed to sync data with server', e);
    }

    // Fetch latest data from the server
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/data`, {
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        
        // Clear local data
        await songsStore.clear();
        await playlistsStore.clear();
        await classesStore.clear();
        await tagsStore.clear();

        // Bulk add new data
        await songsStore.bulkAdd({ songs: data.songs, choreographies: data.choreographies });
        await playlistsStore.bulkAdd(data.playlists);
        await classesStore.bulkAdd(data.classes);
        await tagsStore.bulkAdd(data.tags);
      }
    } catch (e) {
      console.error('Failed to fetch data from server', e);
    }
  }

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
        await syncAndFetchData();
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
        // Also clear local data on logout
        const songsStore = useSongsStore();
        const playlistsStore = usePlaylistsStore();
        const classesStore = useClassesStore();
        const tagsStore = useTagsStore();
        await songsStore.clear();
        await playlistsStore.clear();
        await classesStore.clear();
        await tagsStore.clear();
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

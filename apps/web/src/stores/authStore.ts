import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { User } from '@power-playlist/shared';
import { API_BASE_URL } from '../config';
import { useSongsStore } from './songsStore';
import { usePlaylistsStore } from './playlistsStore';
import { useClassesStore } from './classesStore';
import { useTagsStore } from './tagsStore';
import { useSyncStatusStore } from './syncStatusStore';
import { useThemeStore } from './themeStore';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const isAuthenticated = ref(false);

  async function syncAndFetchData() {
    const syncStatusStore = useSyncStatusStore();
    syncStatusStore.startSync();
    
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
    };

    try {
      await fetch(`${API_BASE_URL}/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
    } catch (e) {
      console.error('Failed to sync data with server', e);
      syncStatusStore.endSync(false, 'Failed to sync data with server');
      return;
    }

    // Fetch latest data from the server
    try {
      const response = await fetch(`${API_BASE_URL}/data`, {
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

        // Bulk add new data
        await songsStore.bulkAdd({ songs: data.songs });
        await playlistsStore.bulkAdd(data.playlists);
        await classesStore.bulkAdd(data.classes);
        await tagsStore.bulkAdd(data.tags);
        
        // Create defaults if server has no data
        let needsResync = false;
        
        if (data.classes.length === 0) {
          const now = new Date();
          await classesStore.clear();
          const db = (await import('../db')).db;
          await db.exerciseClasses.bulkAdd([
            { name: 'Dance2Fit', description: 'Dance fitness routines', createdAt: now, updatedAt: now, userId: user.value!.id },
            { name: 'PiYo', description: 'Pilates and Yoga fusion', createdAt: now, updatedAt: now, userId: user.value!.id },
          ]);
          await classesStore.loadClasses();
          needsResync = true;
        }
        
        if (data.tags.length === 0) {
          const now = new Date();
          await tagsStore.clear();
          const db = (await import('../db')).db;
          await db.tags.bulkAdd([
            { name: 'Warmup', color: '#3498db', createdAt: now, updatedAt: now, userId: user.value!.id },
            { name: 'Cooldown', color: '#9b59b6', createdAt: now, updatedAt: now, userId: user.value!.id },
            { name: 'Arms', color: '#e74c3c', createdAt: now, updatedAt: now, userId: user.value!.id },
            { name: 'Legs', color: '#f39c12', createdAt: now, updatedAt: now, userId: user.value!.id },
          ]);
          await tagsStore.loadTags();
          needsResync = true;
        }
        
        // If we created defaults, sync them back to the server
        if (needsResync) {
          const resyncPayload = {
            songs: songsStore.songs,
            playlists: [],
            classes: classesStore.classes,
            tags: tagsStore.tags,
          };
          
          try {
            await fetch(`${API_BASE_URL}/sync`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              credentials: 'include',
              body: JSON.stringify(resyncPayload),
            });
            
            // Fetch again to get server IDs for the defaults
            const finalResponse = await fetch(`${API_BASE_URL}/data`, {
              headers: {
                'Content-Type': 'application/json',
              },
              credentials: 'include',
            });
            
            if (finalResponse.ok) {
              const finalData = await finalResponse.json();
              await classesStore.bulkAdd(finalData.classes);
              await tagsStore.bulkAdd(finalData.tags);
            }
          } catch (e) {
            console.error('Failed to sync defaults back to server', e);
          }
        }
      }
      syncStatusStore.endSync(true);
    } catch (e) {
      console.error('Failed to fetch data from server', e);
      syncStatusStore.endSync(false, 'Failed to fetch data from server');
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

        try {
          const themeStore = useThemeStore();
          if (typeof userData.darkMode === 'boolean') {
            if (themeStore.isDarkMode !== userData.darkMode) {
              await themeStore.setDarkMode(userData.darkMode);
            }
          } else {
            await updateDarkModePreference(themeStore.isDarkMode);
          }
        } catch (error) {
          console.error('Failed to sync dark mode preference:', error);
        }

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
        // Redirect to home page after successful logout
        window.location.href = '/';
      } else {
        console.error('Logout failed:', response.statusText);
      }
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  }

  async function updateDarkModePreference(darkMode: boolean) {
    if (!isAuthenticated.value || !user.value) {
      return;
    }

    const response = await fetch(`${API_BASE_URL}/me/preferences`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ darkMode }),
    });

    if (!response.ok) {
      throw new Error(`Failed to update dark mode preference: ${response.statusText}`);
    }

    const updatedUser: User = await response.json();
    user.value = updatedUser;
  }

  return {
    user,
    isAuthenticated,
    fetchUser,
    logout,
    updateDarkModePreference,
  };
});

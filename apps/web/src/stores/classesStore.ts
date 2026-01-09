/**
 * Pinia store for managing exercise classes.
 * 
 * This store handles CRUD operations for exercise classes and syncs
 * with the Dexie.js database for offline persistence.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { ExerciseClass, CreateExerciseClassInput } from '../types';
import { LIMITS, LIMIT_MESSAGES } from '../constants';
import { useSyncStatusStore } from './syncStatusStore';
import { API_BASE_URL } from '../config';

export const useClassesStore = defineStore('classes', () => {
  // Reactive state: array of all exercise classes
  const classes = ref<ExerciseClass[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  /**
   * Load all exercise classes from the database into the store.
   * Called on app initialization and after mutations.
   */
  async function loadClasses(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      classes.value = await db.exerciseClasses.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load classes';
      console.error('Failed to load classes:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Add a new exercise class to the database and store.
   */
  async function addClass(input: CreateExerciseClassInput): Promise<number | undefined> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    
    // Check limit
    if (classes.value.length >= LIMITS.MAX_EXERCISE_CLASSES) {
      error.value = LIMIT_MESSAGES.EXERCISE_CLASSES;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      const id = await db.exerciseClasses.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadClasses(); // Refresh store from DB
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync class to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync class');
          });
      }
      
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add class';
      }
      console.error('Failed to add class:', e);
      throw e;
    }
  }

  /**
   * Update an existing exercise class.
   */
  async function updateClass(id: number, updates: Partial<CreateExerciseClassInput>): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    try {
      await db.exerciseClasses.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadClasses();
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync class update to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync class update');
          });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update class';
      console.error('Failed to update class:', e);
    }
  }

  /**
   * Delete an exercise class by ID.
   * Note: This does not remove class associations from songs.
   */
  async function deleteClass(id: number): Promise<void> {
    error.value = null;
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        try {
          const response = await fetch(`${API_BASE_URL}/classes/${id}`, {
            method: 'DELETE',
            credentials: 'include',
          });
          
          if (!response.ok) {
            throw new Error(`Failed to delete class: ${response.statusText}`);
          }
        } catch (syncError) {
          console.error('Failed to delete from server:', syncError);
          error.value = 'Failed to delete from server';
          throw syncError;
        }
      }
      
      await db.exerciseClasses.delete(id);
      await loadClasses();
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to delete class';
      }
      console.error('Failed to delete class:', e);
      throw e;
    }
  }

  /**
   * Sync classes to server.
   */
  async function syncToServer(): Promise<void> {
    const { useTagsStore } = await import('./tagsStore');
    const { useSongsStore } = await import('./songsStore');
    const { usePlaylistsStore } = await import('./playlistsStore');
    
    const tagsStore = useTagsStore();
    const songsStore = useSongsStore();
    const playlistsStore = usePlaylistsStore();
    
    try {
      const response = await fetch(`${API_BASE_URL}/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          songs: songsStore.songs,
          playlists: playlistsStore.playlists,
          classes: classes.value,
          tags: tagsStore.tags,
        }),
      });

      if (!response.ok) {
        throw new Error(`Sync failed: ${response.statusText}`);
      }

      // Fetch updated data from server
      const fetchResponse = await fetch(`${API_BASE_URL}/data`, {
        credentials: 'include',
      });

      if (fetchResponse.ok) {
        const data = await fetchResponse.json();
        await db.exerciseClasses.clear();
        
        if (data.classes.length > 0) {
          await db.exerciseClasses.bulkPut(data.classes);
        }
        
        await loadClasses();
      }
    } catch (e) {
      console.error('Failed to sync classes to server:', e);
      throw e;
    }
  }

  /**
   * Get a single class by ID.
   */
  function getClassById(id: number): ExerciseClass | undefined {
    return classes.value.find(c => c.id === id);
  }

  async function clear() {
    await db.exerciseClasses.clear();
    classes.value = [];
  }

  async function bulkAdd(data: ExerciseClass[]) {
    await db.exerciseClasses.clear();
    if (data.length > 0) {
      await db.exerciseClasses.bulkPut(data);
    }
    await loadClasses();
  }

  return {
    // State
    classes,
    isLoading,
    error,
    // Actions
    loadClasses,
    addClass,
    updateClass,
    deleteClass,
    getClassById,
    clear,
    bulkAdd,
  };
});

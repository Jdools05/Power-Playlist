/**
 * Pinia store for managing tags.
 * 
 * This store handles CRUD operations for tags which can be
 * applied to songs for categorization.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { Tag, CreateTagInput } from '../types';
import { LIMITS, LIMIT_MESSAGES } from '../constants';
import { useSyncStatusStore } from './syncStatusStore';
import { API_BASE_URL } from '../config';

export const useTagsStore = defineStore('tags', () => {
  const tags = ref<Tag[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  /**
   * Load all tags from the database.
   */
  async function loadTags(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      tags.value = await db.tags.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load tags';
      console.error('Failed to load tags:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Add a new tag.
   */
  async function addTag(input: CreateTagInput): Promise<number | undefined> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    
    // Check limit
    if (tags.value.length >= LIMITS.MAX_TAGS) {
      error.value = LIMIT_MESSAGES.TAGS;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      const id = await db.tags.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadTags();
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync tag to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync tag');
          });
      }
      
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add tag';
      }
      console.error('Failed to add tag:', e);
      throw e;
    }
  }

  /**
   * Update an existing tag.
   */
  async function updateTag(id: number, updates: Partial<CreateTagInput>): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    try {
      await db.tags.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadTags();
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync tag update to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync tag update');
          });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update tag';
      console.error('Failed to update tag:', e);
    }
  }

  /**
   * Delete a tag.
   */
  async function deleteTag(id: number): Promise<void> {
    error.value = null;
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        try {
          const response = await fetch(`${API_BASE_URL}/tags/${id}`, {
            method: 'DELETE',
            credentials: 'include',
          });
          
          if (!response.ok) {
            throw new Error(`Failed to delete tag: ${response.statusText}`);
          }
        } catch (syncError) {
          console.error('Failed to delete from server:', syncError);
          error.value = 'Failed to delete from server';
          throw syncError;
        }
      }
      
      await db.tags.delete(id);
      await loadTags();
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to delete tag';
      }
      console.error('Failed to delete tag:', e);
      throw e;
    }
  }

  /**
   * Sync tags to server.
   */
  async function syncToServer(): Promise<void> {
    const { useClassesStore } = await import('./classesStore');
    const { useSongsStore } = await import('./songsStore');
    const { usePlaylistsStore } = await import('./playlistsStore');
    
    const classesStore = useClassesStore();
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
          classes: classesStore.classes,
          tags: tags.value,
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
        await db.tags.clear();
        
        if (data.tags.length > 0) {
          await db.tags.bulkPut(data.tags);
        }
        
        await loadTags();
      }
    } catch (e) {
      console.error('Failed to sync tags to server:', e);
      throw e;
    }
  }

  /**
   * Get a tag by ID.
   */
  function getTagById(id: number): Tag | undefined {
    return tags.value.find(t => t.id === id);
  }

  async function clear() {
    await db.tags.clear();
    tags.value = [];
  }

  async function bulkAdd(data: Tag[]) {
    await db.tags.clear();
    if (data.length > 0) {
      await db.tags.bulkPut(data);
    }
    await loadTags();
  }

  return {
    tags,
    isLoading,
    error,
    loadTags,
    addTag,
    updateTag,
    deleteTag,
    getTagById,
    clear,
    bulkAdd,
  };
});

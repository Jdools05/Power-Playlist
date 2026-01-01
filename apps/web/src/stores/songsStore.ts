/**
 * Pinia store for managing songs and choreographies.
 * 
 * This store handles CRUD operations for songs and their associated
 * choreographies, syncing with Dexie.js for offline persistence.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { Song, Choreography, CreateSongInput, CreateChoreographyInput } from 'shared';
import { LIMITS, LIMIT_MESSAGES } from '../constants';
import { API_BASE_URL } from '../config';
import { useSyncStatusStore } from './syncStatusStore';

export const useSongsStore = defineStore('songs', () => {
  // Reactive state
  const songs = ref<Song[]>([]);
  const choreographies = ref<Choreography[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  /**
   * Load all songs from the database into the store.
   */
  async function loadSongs(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      songs.value = await db.songs.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load songs';
      console.error('Failed to load songs:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Load all choreographies from the database.
   */
  async function loadChoreographies(): Promise<void> {
    try {
      choreographies.value = await db.choreographies.toArray();
    } catch (e) {
      console.error('Failed to load choreographies:', e);
    }
  }

  /**
   * Load both songs and choreographies.
   */
  async function loadAll(): Promise<void> {
    await Promise.all([loadSongs(), loadChoreographies()]);
  }

  /**
   * Add a new song to the database and store.
   */
  async function addSong(input: CreateSongInput): Promise<number | undefined> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    
    // Check limit
    if (songs.value.length >= LIMITS.MAX_SONGS) {
      error.value = LIMIT_MESSAGES.SONGS;
      throw new Error(error.value);
    }
    
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      const now = new Date();
      const id = await db.songs.add({
        ...input,
        tagIds: input.tagIds || [],
        createdAt: now,
        updatedAt: now,
      });
      await loadSongs();
      
      // Sync to server if authenticated
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync song to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync song');
          });
      }
      
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add song';
      }
      console.error('Failed to add song:', e);
      throw e;
    }
  }

  /**
   * Update an existing song.
   */
  async function updateSong(id: number, updates: Partial<CreateSongInput>): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    try {
      await db.songs.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadSongs();
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync song update to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync song update');
          });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update song';
      console.error('Failed to update song:', e);
    }
  }

  /**
   * Delete a song and all its associated choreographies.
   */
  async function deleteSong(id: number): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    try {
      // Use a transaction to ensure atomic deletion
      await db.transaction('rw', [db.songs, db.choreographies], async () => {
        // Delete all choreographies for this song
        await db.choreographies.where('songId').equals(id).delete();
        // Delete the song
        await db.songs.delete(id);
      });
      await loadAll();
      
      // Sync to server if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync song deletion to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync deletion');
          });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete song';
      console.error('Failed to delete song:', e);
    }
  }

  /**
   * Sync songs to server using bulk sync endpoint.
   */
  async function syncToServer(): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          songs: songs.value,
          playlists: [],
          classes: [],
          tags: [],
          choreographies: choreographies.value,
        }),
      });

      if (!response.ok) {
        throw new Error(`Sync failed: ${response.statusText}`);
      }

      // Fetch updated data from server
      const fetchResponse = await fetch(`${API_BASE_URL}/api/v1/data`, {
        credentials: 'include',
      });

      if (fetchResponse.ok) {
        const data = await fetchResponse.json();
        await db.songs.clear();
        await db.choreographies.clear();
        
        if (data.songs.length > 0) {
          await db.songs.bulkPut(data.songs);
        }
        if (data.choreographies.length > 0) {
          await db.choreographies.bulkPut(data.choreographies);
        }
        
        await loadAll();
      }
    } catch (e) {
      console.error('Failed to sync songs to server:', e);
      throw e;
    }
  }

  /**
   * Add a choreography to a song.
   */
  async function addChoreography(input: CreateChoreographyInput): Promise<number | undefined> {
    error.value = null;
    
    // Check limit per song
    const existingCount = choreographies.value.filter(c => c.songId === input.songId).length;
    if (existingCount >= LIMITS.MAX_CHOREOGRAPHIES_PER_SONG) {
      error.value = LIMIT_MESSAGES.CHOREOGRAPHIES;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      const id = await db.choreographies.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadChoreographies();
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add choreography';
      }
      console.error('Failed to add choreography:', e);
      throw e;
    }
  }

  /**
   * Update a choreography.
   */
  async function updateChoreography(
    id: number,
    updates: Partial<CreateChoreographyInput>
  ): Promise<void> {
    error.value = null;
    try {
      await db.choreographies.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadChoreographies();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update choreography';
      console.error('Failed to update choreography:', e);
    }
  }

  /**
   * Delete a choreography by ID.
   */
  async function deleteChoreography(id: number): Promise<void> {
    error.value = null;
    try {
      await db.choreographies.delete(id);
      await loadChoreographies();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete choreography';
      console.error('Failed to delete choreography:', e);
    }
  }

  /**
   * Get a song by ID.
   */
  function getSongById(id: number): Song | undefined {
    return songs.value.find(s => s.id === id);
  }

  /**
   * Get all choreographies for a specific song.
   */
  function getChoreographiesForSong(songId: number): Choreography[] {
    return choreographies.value.filter(c => c.songId === songId);
  }

  /**
   * Computed: Get songs filtered by class ID.
   */
  function getSongsByClassId(classId: number): Song[] {
    return songs.value.filter(s => s.classIds.includes(classId));
  }

  /**
   * Format duration from seconds to MM:SS string.
   */
  function formatDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  async function clear() {
    await Promise.all([db.songs.clear(), db.choreographies.clear()]);
    songs.value = [];
    choreographies.value = [];
  }

  async function bulkAdd(data: { songs: Song[], choreographies: Choreography[] }) {
    await db.songs.clear();
    await db.choreographies.clear();
    
    if (data.songs.length > 0) {
      await db.songs.bulkPut(data.songs);
    }
    if (data.choreographies.length > 0) {
      await db.choreographies.bulkPut(data.choreographies);
    }
    
    await loadAll();
  }

  return {
    // State
    songs,
    choreographies,
    isLoading,
    error,
    // Actions
    loadSongs,
    loadChoreographies,
    loadAll,
    addSong,
    updateSong,
    deleteSong,
    addChoreography,
    updateChoreography,
    deleteChoreography,
    clear,
    bulkAdd,
    // Getters
    getSongById,
    getChoreographiesForSong,
    getSongsByClassId,
    formatDuration,
  };
});

/**
 * Pinia store for managing songs and choreographies.
 * 
 * This store handles CRUD operations for songs and their associated
 * choreographies, syncing with Dexie.js for offline persistence.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { Song, CreateSongInput, WeightCategory } from 'shared';
import { LIMITS, LIMIT_MESSAGES } from '../constants';
import { API_BASE_URL } from '../config';
import { useSyncStatusStore } from './syncStatusStore';

export type CollectionUpdateMode = 'add' | 'set';
export type BulkSongWeightValue = WeightCategory | 'none';

export interface BulkSongEditInput {
  updateMode: CollectionUpdateMode;
  classIds?: number[];
  tagIds?: number[];
  weight?: BulkSongWeightValue;
}

export const useSongsStore = defineStore('songs', () => {
  // Reactive state
  const songs = ref<Song[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  function normalizeIds(ids: number[] | undefined): number[] {
    if (!ids) return [];
    return Array.from(
      new Set(ids.filter(id => Number.isInteger(id) && id > 0))
    );
  }

  function mergeUniqueIds(existingIds: number[], idsToAdd: number[]): number[] {
    const idSet = new Set(existingIds);
    for (const id of idsToAdd) {
      idSet.add(id);
    }
    return Array.from(idSet);
  }

  function areIdArraysEqual(a: number[], b: number[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }

  /**
   * Load all songs from the database into the store.
   */
  async function loadSongs(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      const allSongs = await db.songs.toArray();
      songs.value = allSongs.filter(s => !s.deletedAt);
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load songs';
      console.error('Failed to load songs:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Load songs.
   */
  async function loadAll(): Promise<void> {
    await loadSongs();
  }

  /**
   * Add a new song to the database and store.
   */
  async function addSong(
    input: CreateSongInput,
    options?: { skipSync?: boolean }
  ): Promise<number | undefined> {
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
      
      // Sync to server if authenticated (skipped during bulk imports which sync once at the end)
      if (authStore.isAuthenticated && !options?.skipSync) {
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
   * Apply bulk edits to multiple songs.
   * Class/tag updates can either add to existing values or set replacements.
   * Weight updates are always set as a single exclusive value.
   */
  async function bulkEditSongs(songIds: number[], updates: BulkSongEditInput): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;

    const targetSongIds = Array.from(
      new Set(songIds.filter(id => Number.isInteger(id) && id > 0))
    );

    if (targetSongIds.length === 0) {
      return;
    }

    const shouldUpdateClasses = updates.classIds !== undefined;
    const shouldUpdateTags = updates.tagIds !== undefined;
    const shouldUpdateWeight = updates.weight !== undefined;

    if (!shouldUpdateClasses && !shouldUpdateTags && !shouldUpdateWeight) {
      return;
    }

    const normalizedClassIds = normalizeIds(updates.classIds);
    const normalizedTagIds = normalizeIds(updates.tagIds);
    const now = new Date();
    let updatedCount = 0;

    try {
      await db.transaction('rw', db.songs, async () => {
        for (const id of targetSongIds) {
          const song = await db.songs.get(id);
          if (!song || song.deletedAt) {
            continue;
          }

          const songUpdates: Partial<CreateSongInput> = {};
          let hasChanges = false;

          if (shouldUpdateClasses) {
            const nextClassIds = updates.updateMode === 'set'
              ? normalizedClassIds
              : mergeUniqueIds(song.classIds, normalizedClassIds);

            if (!areIdArraysEqual(song.classIds, nextClassIds)) {
              songUpdates.classIds = nextClassIds;
              hasChanges = true;
            }
          }

          if (shouldUpdateTags) {
            const currentTagIds = song.tagIds || [];
            const nextTagIds = updates.updateMode === 'set'
              ? normalizedTagIds
              : mergeUniqueIds(currentTagIds, normalizedTagIds);

            if (!areIdArraysEqual(currentTagIds, nextTagIds)) {
              songUpdates.tagIds = nextTagIds;
              hasChanges = true;
            }
          }

          if (shouldUpdateWeight) {
            if (updates.weight === 'none') {
              if (song.usesWeights || song.weightCategory !== undefined) {
                songUpdates.usesWeights = false;
                songUpdates.weightCategory = undefined;
                hasChanges = true;
              }
            } else if (!song.usesWeights || song.weightCategory !== updates.weight) {
              songUpdates.usesWeights = true;
              songUpdates.weightCategory = updates.weight;
              hasChanges = true;
            }
          }

          if (hasChanges) {
            await db.songs.update(id, {
              ...songUpdates,
              updatedAt: now,
            });
            updatedCount++;
          }
        }
      });

      if (updatedCount === 0) {
        return;
      }

      await loadSongs();

      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        syncToServer()
          .then(() => syncStatusStore.endSync(true))
          .catch(err => {
            console.error('Failed to sync bulk song update to server:', err);
            syncStatusStore.endSync(false, 'Failed to sync bulk song update');
          });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to bulk update songs';
      console.error('Failed to bulk update songs:', e);
      throw e;
    }
  }

  /**
   * Delete a song.
   */
  async function deleteSong(id: number): Promise<void> {
    error.value = null;
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        try {
          const response = await fetch(`${API_BASE_URL}/songs/${id}`, {
            method: 'DELETE',
            credentials: 'include',
          });
          
          if (!response.ok) {
            throw new Error(`Failed to delete song: ${response.statusText}`);
          }
        } catch (syncError) {
          console.error('Failed to delete from server:', syncError);
          error.value = 'Failed to delete from server';
          throw syncError;
        }
      }
      
      const now = new Date();
      await db.songs.update(id, { deletedAt: now });
      await loadSongs();
      
      const { usePlaylistsStore } = await import('./playlistsStore');
      const playlistsStore = usePlaylistsStore();
      const affectedPlaylists = playlistsStore.playlists.filter(p => 
        p.songIds.includes(id)
      );
      
      for (const playlist of affectedPlaylists) {
        await playlistsStore.updatePlaylist(playlist.id!, {
          songIds: playlist.songIds.filter(songId => songId !== id)
        });
      }
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to delete song';
      }
      console.error('Failed to delete song:', e);
      throw e;
    }
  }

  /**
   * Sync songs to server using bulk sync endpoint.
   */
  async function syncToServer(): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/sync`, {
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
        }),
      });

      if (!response.ok) {
        let serverMessage = '';
        try {
          const errData = await response.json();
          serverMessage = errData?.message || errData?.error || '';
        } catch {
          // ignore non-JSON body
        }
        throw new Error(serverMessage || `Sync failed (HTTP ${response.status})`);
      }

      // Fetch updated data from server
      const fetchResponse = await fetch(`${API_BASE_URL}/data`, {
        credentials: 'include',
      });

      if (fetchResponse.ok) {
        const data = await fetchResponse.json();
        await db.songs.clear();
        
        if (data.songs.length > 0) {
          await db.songs.bulkPut(data.songs);
        }
        
        await loadSongs();
      }
    } catch (e) {
      console.error('Failed to sync songs to server:', e);
      throw e;
    }
  }

  /**
   * Get a song by ID.
   */
  function getSongById(id: number): Song | undefined {
    return songs.value.find(s => s.id === id);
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
    await db.songs.clear();
    songs.value = [];
  }

  async function bulkAdd(data: { songs: Song[] }) {
    await db.songs.clear();
    
    if (data.songs.length > 0) {
      await db.songs.bulkPut(data.songs);
    }
    
    await loadSongs();
  }

  return {
    // State
    songs,
    isLoading,
    error,
    // Actions
    loadSongs,
    loadAll,
    addSong,
    updateSong,
    bulkEditSongs,
    deleteSong,
    syncToServer,
    clear,
    bulkAdd,
    // Getters
    getSongById,
    getSongsByClassId,
    formatDuration,
  };
});

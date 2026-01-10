/**
 * Pinia store for managing playlists.
 * 
 * This store handles CRUD operations for playlists with optimistic updates
 * and timestamp-based sync. All mutations queue patches for sync with the API.
 */

import { defineStore } from 'pinia';
import { ref, toRaw } from 'vue';
import { db } from '../db';
import type { Playlist, CreatePlaylistInput, Song } from '../types';
import { useSongsStore } from './songsStore';
import { useSyncStatusStore } from './syncStatusStore';
import { LIMITS, LIMIT_MESSAGES } from '../constants';
import * as syncService from '../services/syncService';

export const usePlaylistsStore = defineStore('playlists', () => {
  // Reactive state
  const playlists = ref<Playlist[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);
  const conflicts = ref<Array<{ patch: any; serverVersion: Playlist }>>([]);

  /**
   * Load all playlists from the database into the store.
   */
  async function loadPlaylists(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      playlists.value = await db.playlists.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load playlists';
      console.error('Failed to load playlists:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Sync playlists with the API server.
   * Fetches server data, applies local patches, and attempts to sync queued changes.
   */
  async function syncWithServer(): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    syncStatusStore.startSync();
    isLoading.value = true;
    error.value = null;
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (!authStore.isAuthenticated) {
        await loadPlaylists();
        isLoading.value = false;
        syncStatusStore.endSync(true);
        return;
      }
      
      const localPlaylists = await db.playlists.toArray();
      const serverPlaylists = await syncService.fetchPlaylistsFromAPI();
      
      const serverIds = new Set(serverPlaylists.map(p => p.id));
      const localOnlyPlaylists = localPlaylists.filter(p => p.id && !serverIds.has(p.id));
      
      for (const localPlaylist of localOnlyPlaylists) {
        try {
          const { id, ...playlistData } = localPlaylist;
          const serverPlaylist = await syncService.createPlaylistOnAPI(playlistData);
          await db.playlists.delete(id!);
          await db.playlists.put({
            ...serverPlaylist,
            createdAt: new Date(serverPlaylist.createdAt),
            updatedAt: new Date(serverPlaylist.updatedAt),
          });
        } catch (e) {
          console.error('Failed to create playlist on server:', e);
        }
      }
      
      const updatedServerPlaylists = await syncService.fetchPlaylistsFromAPI();
      const mergedPlaylists = await syncService.applyLocalPatches(updatedServerPlaylists);
      
      await db.playlists.clear();
      await db.playlists.bulkPut(mergedPlaylists);
      
      const syncResult = await syncService.syncPatches();
      conflicts.value = syncResult.conflicts;
      
      await loadPlaylists();
      syncStatusStore.endSync(true);
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to sync with server';
      console.error('Failed to sync with server:', e);
      await loadPlaylists();
      syncStatusStore.endSync(false, error.value);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Add a new playlist to the database and store.
   * If authenticated, also creates on server.
   */
  async function addPlaylist(input: CreatePlaylistInput): Promise<number | undefined> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    
    // Check limits
    if (playlists.value.length >= LIMITS.MAX_PLAYLISTS) {
      error.value = LIMIT_MESSAGES.PLAYLISTS;
      throw new Error(error.value);
    }
    
    if (input.songIds && input.songIds.length > LIMITS.MAX_SONGS_PER_PLAYLIST) {
      error.value = LIMIT_MESSAGES.PLAYLIST_SONGS;
      throw new Error(error.value);
    }
    
    try {
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        syncStatusStore.startSync();
        const serverPlaylist = await syncService.createPlaylistOnAPI(input);
        await db.playlists.put({
          ...serverPlaylist,
          createdAt: new Date(serverPlaylist.createdAt),
          updatedAt: new Date(serverPlaylist.updatedAt),
        });
        await loadPlaylists();
        syncStatusStore.endSync(true);
        return serverPlaylist.id;
      } else {
        const now = new Date();
        const id = await db.playlists.add({
          ...input,
          createdAt: now,
          updatedAt: now,
        });
        await loadPlaylists();
        return id;
      }
    } catch (e) {
      const syncStatusStore = useSyncStatusStore();
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add playlist';
      }
      console.error('Failed to add playlist:', e);
      syncStatusStore.endSync(false, error.value);
      throw e;
    }
  }

  /**
   * Update an existing playlist with optimistic update and patch queueing.
   */
  async function updatePlaylist(id: number, updates: Partial<CreatePlaylistInput>): Promise<void> {
    const syncStatusStore = useSyncStatusStore();
    error.value = null;
    
    if (updates.songIds && updates.songIds.length > LIMITS.MAX_SONGS_PER_PLAYLIST) {
      error.value = LIMIT_MESSAGES.PLAYLIST_SONGS;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      
      // Optimistic update locally
      await db.playlists.update(id, {
        ...updates,
        updatedAt: now,
      });
      await loadPlaylists();
      
      // Check if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        // Send update to server immediately
        try {
          syncStatusStore.startSync();
          const result = await syncService.sendPlaylistPatch(id, updates, now);
          
          if (result.success && result.data) {
            await db.playlists.update(id, {
              createdAt: new Date(result.data.createdAt),
              updatedAt: new Date(result.data.updatedAt),
            });
            syncStatusStore.endSync(true);
          } else if (result.conflict) {
            const existingPatches = await syncService.getQueuedPatches('playlist', id);
            
            if (existingPatches.length === 0) {
              await syncService.queuePatch({
                entity: 'playlist',
                entityId: id,
                patch: toRaw(updates),
                updatedAt: now,
              });
            }
            
            conflicts.value = [{ 
              patch: { 
                entity: 'playlist', 
                entityId: id, 
                patch: toRaw(updates), 
                updatedAt: now 
              }, 
              serverVersion: result.conflict.serverVersion 
            }];
            syncStatusStore.endSync(false, 'Sync conflict detected');
          }
        } catch (syncError) {
          // Queue patch for later if sync fails
          console.warn('Failed to sync immediately, queueing patch:', syncError);
          await syncService.queuePatch({
            entity: 'playlist',
            entityId: id,
            patch: toRaw(updates),
            updatedAt: now,
          });
          syncStatusStore.endSync(false, 'Queued for later sync');
        }
      } else {
        // Not authenticated, just keep local changes
        console.log('Not authenticated, changes saved locally only');
      }
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to update playlist';
      }
      console.error('Failed to update playlist:', e);
      throw e;
    }
  }

  /**
   * Delete a playlist by ID.
   * Note: This only removes the playlist, not the songs in it.
   */
  async function deletePlaylist(id: number): Promise<void> {
    error.value = null;
    try {
      // Check if authenticated
      const { useAuthStore } = await import('./authStore');
      const authStore = useAuthStore();
      
      if (authStore.isAuthenticated) {
        // Delete from server first
        try {
          await syncService.deletePlaylistOnAPI(id);
        } catch (syncError) {
          console.error('Failed to delete from server:', syncError);
          error.value = 'Failed to delete from server';
          throw syncError;
        }
      }
      
      // Delete locally
      await db.playlists.delete(id);
      await loadPlaylists();
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to delete playlist';
      }
      console.error('Failed to delete playlist:', e);
      throw e;
    }
  }

  /**
   * Add a song to a playlist.
   */
  async function addSongToPlaylist(playlistId: number, songId: number): Promise<void> {
    const playlist = playlists.value.find(p => p.id === playlistId);
    if (!playlist) {
      error.value = 'Playlist not found';
      return;
    }

    const songsStore = useSongsStore();
    const song = songsStore.getSongById(songId);
    if (!song || song.deletedAt) {
      error.value = 'Song not found or has been deleted';
      return;
    }

    // Avoid duplicates
    if (playlist.songIds.includes(songId)) {
      return;
    }

    await updatePlaylist(playlistId, {
      songIds: [...playlist.songIds, songId],
    });
  }

  /**
   * Add multiple songs to a playlist in a single transaction.
   */
  async function addSongsToPlaylist(playlistId: number, songIds: number[]): Promise<void> {
    const playlist = playlists.value.find(p => p.id === playlistId);
    if (!playlist) {
      error.value = 'Playlist not found';
      return;
    }

    const songsStore = useSongsStore();
    const validSongIds = songIds.filter(id => {
      const song = songsStore.getSongById(id);
      return song && !song.deletedAt;
    });

    const existingIds = new Set(playlist.songIds);
    const newSongIds = validSongIds.filter(id => !existingIds.has(id));
    
    if (newSongIds.length === 0) {
      return;
    }

    await updatePlaylist(playlistId, {
      songIds: [...playlist.songIds, ...newSongIds],
    });
  }

  /**
   * Remove a song from a playlist.
   */
  async function removeSongFromPlaylist(playlistId: number, songId: number): Promise<void> {
    const playlist = playlists.value.find(p => p.id === playlistId);
    if (!playlist) {
      error.value = 'Playlist not found';
      return;
    }

    await updatePlaylist(playlistId, {
      songIds: playlist.songIds.filter(id => id !== songId),
    });
  }

  /**
   * Remove multiple songs from a playlist in a single transaction.
   */
  async function removeSongsFromPlaylist(playlistId: number, songIds: number[]): Promise<void> {
    const playlist = playlists.value.find(p => p.id === playlistId);
    if (!playlist) {
      error.value = 'Playlist not found';
      return;
    }

    const idsToRemove = new Set(songIds);
    const newSongIds = playlist.songIds.filter(id => !idsToRemove.has(id));
    
    // Only update if there are actual changes
    if (newSongIds.length === playlist.songIds.length) {
      return;
    }

    await updatePlaylist(playlistId, {
      songIds: newSongIds,
    });
  }

  /**
   * Reorder songs in a playlist.
   */
  async function reorderPlaylistSongs(playlistId: number, newSongIds: number[]): Promise<void> {
    await updatePlaylist(playlistId, { songIds: newSongIds });
  }

  /**
   * Get a playlist by ID.
   */
  function getPlaylistById(id: number): Playlist | undefined {
    return playlists.value.find(p => p.id === id);
  }

  /**
   * Get all songs in a playlist with full song data.
   */
  function getPlaylistSongs(playlistId: number): Song[] {
    const playlist = playlists.value.find(p => p.id === playlistId);
    if (!playlist) return [];

    const songsStore = useSongsStore();
    return playlist.songIds
      .map(id => songsStore.getSongById(id))
      .filter((song): song is Song => song !== undefined && !song.deletedAt);
  }

  /**
   * Calculate total duration of a playlist in seconds.
   */
  function getPlaylistDuration(playlistId: number): number {
    const songs = getPlaylistSongs(playlistId);
    return songs.reduce((total, song) => total + song.durationSeconds, 0);
  }

  /**
   * Format playlist duration as human-readable string.
   */
  function formatPlaylistDuration(playlistId: number): string {
    const totalSeconds = getPlaylistDuration(playlistId);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Resolve a sync conflict by keeping the local version.
   */
  async function resolveConflictKeepLocal(conflictIndex: number): Promise<void> {
    const conflict = conflicts.value[conflictIndex];
    if (!conflict) return;
    
    const syncStatusStore = useSyncStatusStore();
    syncStatusStore.startSync();
    
    try {
      const patches = await syncService.getQueuedPatches('playlist', conflict.patch.entityId);
      if (patches.length > 0 && patches[0]) {
        await syncService.resolveConflictKeepLocal(patches[0].id!);
        
        const syncResult = await syncService.syncPatches();
        conflicts.value = syncResult.conflicts;
        await loadPlaylists();
        syncStatusStore.endSync(true);
      } else {
        conflicts.value.splice(conflictIndex, 1);
        syncStatusStore.endSync(true);
      }
    } catch (e) {
      console.error('Failed to resolve conflict:', e);
      syncStatusStore.endSync(false, 'Failed to resolve conflict');
    }
  }

  /**
   * Resolve a sync conflict by accepting the server version.
   */
  async function resolveConflictUseServer(conflictIndex: number): Promise<void> {
    const conflict = conflicts.value[conflictIndex];
    if (!conflict) return;
    
    const syncStatusStore = useSyncStatusStore();
    syncStatusStore.startSync();
    
    try {
      const patches = await syncService.getQueuedPatches('playlist', conflict.patch.entityId);
      if (patches.length > 0 && patches[0]) {
        await syncService.resolveConflictUseServer(patches[0].id!, toRaw(conflict.serverVersion));
      }
      
      conflicts.value.splice(conflictIndex, 1);
      await loadPlaylists();
      syncStatusStore.endSync(true);
    } catch (e) {
      console.error('Failed to resolve conflict:', e);
      conflicts.value.splice(conflictIndex, 1);
      await loadPlaylists();
      syncStatusStore.endSync(false, 'Failed to resolve conflict');
    }
  }

  async function clear() {
    await db.playlists.clear();
    playlists.value = [];
  }

  async function bulkAdd(data: Playlist[]) {
    await db.playlists.bulkAdd(data);
    await loadPlaylists();
  }

  return {
    // State
    playlists,
    isLoading,
    error,
    conflicts,
    // Actions
    loadPlaylists,
    syncWithServer,
    addPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    addSongsToPlaylist,
    removeSongFromPlaylist,
    removeSongsFromPlaylist,
    reorderPlaylistSongs,
    resolveConflictKeepLocal,
    resolveConflictUseServer,
    clear,
    bulkAdd,
    // Getters
    getPlaylistById,
    getPlaylistSongs,
    getPlaylistDuration,
    formatPlaylistDuration,
  };
});

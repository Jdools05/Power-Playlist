/**
 * Pinia store for managing playlists.
 * 
 * This store handles CRUD operations for playlists and syncs
 * with Dexie.js for offline persistence. Playlists contain
 * ordered references to songs.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { Playlist, CreatePlaylistInput, Song } from '../types';
import { useSongsStore } from './songsStore';
import { LIMITS, LIMIT_MESSAGES } from '../constants';

export const usePlaylistsStore = defineStore('playlists', () => {
  // Reactive state
  const playlists = ref<Playlist[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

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
   * Add a new playlist to the database and store.
   */
  async function addPlaylist(input: CreatePlaylistInput): Promise<number | undefined> {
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
      const now = new Date();
      const id = await db.playlists.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadPlaylists();
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add playlist';
      }
      console.error('Failed to add playlist:', e);
      throw e;
    }
  }

  /**
   * Update an existing playlist.
   */
  async function updatePlaylist(id: number, updates: Partial<CreatePlaylistInput>): Promise<void> {
    error.value = null;
    
    // Check song limit if updating songIds
    if (updates.songIds && updates.songIds.length > LIMITS.MAX_SONGS_PER_PLAYLIST) {
      error.value = LIMIT_MESSAGES.PLAYLIST_SONGS;
      throw new Error(error.value);
    }
    
    try {
      await db.playlists.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadPlaylists();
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
      await db.playlists.delete(id);
      await loadPlaylists();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete playlist';
      console.error('Failed to delete playlist:', e);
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

    // Avoid duplicates
    if (playlist.songIds.includes(songId)) {
      return;
    }

    await updatePlaylist(playlistId, {
      songIds: [...playlist.songIds, songId],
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
      .filter((song): song is Song => song !== undefined);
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
    // Actions
    loadPlaylists,
    addPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    reorderPlaylistSongs,
    clear,
    bulkAdd,
    // Getters
    getPlaylistById,
    getPlaylistSongs,
    getPlaylistDuration,
    formatPlaylistDuration,
  };
});

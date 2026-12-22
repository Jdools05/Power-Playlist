<!--
  PlaylistList.vue
  
  Displays a list of all playlists with options to edit, delete,
  or view playlist details. Emits events for parent handling.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import Modal from './Modal.vue';
import { usePlaylistsStore, useSongsStore, useAuthStore, useSpotifyStore, useNotificationsStore } from '../stores';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';
import type { Playlist } from '../types';
import type { SpotifyPlaylist, SpotifyTrack } from '@power-playlist/shared';

// Store references
const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const authStore = useAuthStore();
const spotifyStore = useSpotifyStore();
const notificationsStore = useNotificationsStore();

const showSpotifyImportModal = ref(false);
const spotifyPlaylists = ref<SpotifyPlaylist[]>([]);
const selectedSpotifyPlaylistId = ref<string | null>(null);
const loadingSpotifyPlaylists = ref(false);
const spotifyPlaylistsError = ref('');
const isImporting = ref(false);
const importProgressText = ref('');
const cancelImportRequested = ref(false);

// Events emitted to parent component
const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'edit', playlist: Playlist): void;
  (e: 'select', playlist: Playlist): void;
}>();

// Computed list of playlists sorted by most recently updated
const sortedPlaylists = computed(() => {
  return [...playlistsStore.playlists].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
});

const showSpotifyIndicators = computed(
  () => authStore.isAuthenticated && spotifyStore.isConnected
);
const importedSpotifyPlaylistIds = computed(
  () =>
    new Set(
      playlistsStore.playlists
        .map((playlist) => playlist.spotifyPlaylistId)
        .filter((spotifyPlaylistId): spotifyPlaylistId is string => !!spotifyPlaylistId)
    )
);

/**
 * Handle playlist deletion with confirmation.
 */
async function handleDelete(playlist: Playlist) {
  if (playlist.id && confirm(`Delete playlist "${playlist.name}"?`)) {
    await playlistsStore.deletePlaylist(playlist.id);
  }
}

/**
 * Get song count for a playlist.
 */
function getSongCount(playlist: Playlist): number {
  if (!playlist.id) return 0;
  return playlistsStore.getPlaylistSongs(playlist.id).length;
}

/**
 * Get formatted duration for a playlist.
 */
function getDuration(playlist: Playlist): string {
  if (!playlist.id) return '0:00';
  return playlistsStore.formatPlaylistDuration(playlist.id);
}

async function openSpotifyImportModal() {
  showSpotifyImportModal.value = true;
  selectedSpotifyPlaylistId.value = null;
  await loadImportableSpotifyPlaylists();
}

function closeSpotifyImportModal() {
  if (isImporting.value) {
    cancelImportRequested.value = true;
    return;
  }
  showSpotifyImportModal.value = false;
  selectedSpotifyPlaylistId.value = null;
  importProgressText.value = '';
}

function cancelImport() {
  cancelImportRequested.value = true;
  importProgressText.value = 'Cancelling...';
}

async function loadImportableSpotifyPlaylists() {
  loadingSpotifyPlaylists.value = true;
  spotifyPlaylistsError.value = '';
  spotifyPlaylists.value = [];

  try {
    const result = await spotifyApi.getUserPlaylists(50, 0);
    const linkedSpotifyIds = importedSpotifyPlaylistIds.value;
    spotifyPlaylists.value = result.playlists.filter(
      (p) => !linkedSpotifyIds.has(p.id)
    );
  } catch (error: any) {
    if (error instanceof SpotifyAuthError) {
      spotifyStore.setConnected(false);
      spotifyPlaylistsError.value = error.message;
      notificationsStore.showNotification(error.message, 'error');
    } else {
      spotifyPlaylistsError.value = error?.message || 'Failed to load Spotify playlists';
    }
  } finally {
    loadingSpotifyPlaylists.value = false;
  }
}

async function fetchAllPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
  const tracks: SpotifyTrack[] = [];
  const limit = 50;
  let offset = 0;

  while (true) {
    const result = await spotifyApi.getPlaylistTracks(playlistId, limit, offset);
    tracks.push(...result.tracks);

    offset += result.limit;
    if (offset >= result.total || result.tracks.length === 0) {
      break;
    }
  }

  return tracks;
}

async function handleImportSelectedPlaylist() {
  if (!selectedSpotifyPlaylistId.value) {
    notificationsStore.showNotification('Please select a Spotify playlist', 'error');
    return;
  }

  const spotifyPlaylist = spotifyPlaylists.value.find(p => p.id === selectedSpotifyPlaylistId.value);
  if (!spotifyPlaylist) {
    notificationsStore.showNotification('Selected playlist not found', 'error');
    return;
  }

  isImporting.value = true;
  cancelImportRequested.value = false;
  importProgressText.value = 'Fetching playlist tracks...';
  spotifyPlaylistsError.value = '';

  try {
    const spotifyTracks = await fetchAllPlaylistTracks(spotifyPlaylist.id);
    if (cancelImportRequested.value) {
      notificationsStore.showNotification('Playlist import cancelled', 'error');
      return;
    }

    const existingSongsBySpotifyId = new Map(
      songsStore.songs
        .filter(song => song.spotifyId)
        .map(song => [song.spotifyId as string, song])
    );

    let createdSongs = 0;
    let reusedSongs = 0;
    let processed = 0;

    for (const track of spotifyTracks) {
      if (cancelImportRequested.value) {
        break;
      }

      processed += 1;
      importProgressText.value = `Importing ${processed} / ${spotifyTracks.length} tracks...`;

      const existingSong = existingSongsBySpotifyId.get(track.id);
      if (existingSong?.id) {
        reusedSongs += 1;
        continue;
      }

      const newSongId = await songsStore.addSong(
        {
          name: track.name,
          durationSeconds: track.durationSeconds,
          spotifyId: track.id,
          albumArtUrl: track.images[0]?.url,
          classIds: [],
          tagIds: [],
          usesWeights: false,
        },
        { skipSync: true }
      );

      const resolvedSong = newSongId
        ? songsStore.getSongById(newSongId)
        : songsStore.songs.find(song => song.spotifyId === track.id);

      if (resolvedSong?.id) {
        existingSongsBySpotifyId.set(track.id, resolvedSong);
        createdSongs += 1;
      }
    }

    if (cancelImportRequested.value) {
      if (authStore.isAuthenticated && createdSongs > 0) {
        await songsStore.syncToServer();
      }
      notificationsStore.showNotification(
        `Import cancelled after ${processed} tracks (${createdSongs} new songs saved).`,
        'error'
      );
      return;
    }

    // Ensure newly created songs are persisted on server before creating
    // a server-backed playlist, then remap IDs from current store state.
    if (authStore.isAuthenticated && createdSongs > 0) {
      importProgressText.value = 'Syncing imported songs...';
      await songsStore.syncToServer();
    }

    const currentSongsBySpotifyId = new Map(
      songsStore.songs
        .filter(song => song.spotifyId && song.id)
        .map(song => [song.spotifyId as string, song.id as number])
    );
    const importedSongIds = spotifyTracks
      .map(track => currentSongsBySpotifyId.get(track.id))
      .filter((id): id is number => typeof id === 'number');

    await playlistsStore.addPlaylist({
      name: spotifyPlaylist.name,
      description: spotifyPlaylist.description ?? undefined,
      spotifyPlaylistId: spotifyPlaylist.id,
      songIds: importedSongIds,
    });

    notificationsStore.showNotification(
      `Imported "${spotifyPlaylist.name}" (${createdSongs} new songs, ${reusedSongs} existing)`,
      'success'
    );
    isImporting.value = false;
    closeSpotifyImportModal();
  } catch (error: any) {
    console.error('Failed to import Spotify playlist:', error);
    if (error instanceof SpotifyAuthError) {
      spotifyStore.setConnected(false);
    }
    const message = error?.message || 'Failed to import Spotify playlist';
    spotifyPlaylistsError.value = message;
    notificationsStore.showNotification(message, 'error');
  } finally {
    isImporting.value = false;
    cancelImportRequested.value = false;
    importProgressText.value = '';
  }
}
</script>

<template>
  <div class="playlist-list">
    <div class="action-bar">
      <button class="btn-create" @click="emit('create')">
        ✨ New Playlist
      </button>
      <button
        v-if="authStore.isAuthenticated && spotifyStore.isConnected"
        class="btn-import"
        @click="openSpotifyImportModal"
      >
        🎧 Import from Spotify
      </button>
    </div>

    <!-- Loading state -->
    <div v-if="playlistsStore.isLoading" class="loading">
      Loading playlists...
    </div>
    
    <!-- Error state -->
    <div v-else-if="playlistsStore.error" class="error">
      {{ playlistsStore.error }}
    </div>
    
    <!-- Empty state -->
    <div v-else-if="sortedPlaylists.length === 0" class="empty">
      <p>No playlists yet. Create your first playlist!</p>
    </div>
    
    <!-- Playlist cards -->
    <div v-else class="playlists">
      <div
        v-for="playlist in sortedPlaylists"
        :key="playlist.id"
        class="playlist-card"
        @click="emit('select', playlist)"
      >
        <div class="playlist-info">
          <div class="playlist-title-row">
            <h3>{{ playlist.name }}</h3>
            <span
              v-if="playlist.spotifyPlaylistId && showSpotifyIndicators"
              class="spotify-linked-badge"
              :title="`Spotify ID: ${playlist.spotifyPlaylistId}`"
            >
              🎧 Spotify linked
            </span>
          </div>
          <p v-if="playlist.description" class="description">
            {{ playlist.description }}
          </p>
          <div class="meta">
            <span>{{ getSongCount(playlist) }} songs</span>
            <span>•</span>
            <span>{{ getDuration(playlist) }}</span>
          </div>
        </div>
        
        <div class="playlist-actions" @click.stop>
          <button class="btn-icon" @click="emit('edit', playlist)" title="Edit">
            ✏️
          </button>
          <button class="btn-icon" @click="handleDelete(playlist)" title="Delete">
            🗑️
          </button>
        </div>
      </div>
    </div>

    <Modal :show="showSpotifyImportModal" @close="closeSpotifyImportModal">
      <div class="spotify-import-modal">
        <h3>Import Spotify Playlist</h3>
        <p class="modal-subtitle">Select a playlist to copy into your local library.</p>

        <div v-if="loadingSpotifyPlaylists" class="modal-state">
          Loading copyable playlists...
        </div>
        <div v-else-if="spotifyPlaylistsError" class="modal-error">
          {{ spotifyPlaylistsError }}
        </div>
        <div v-else-if="spotifyPlaylists.length === 0" class="modal-state">
          No copyable Spotify playlists found.
        </div>
        <div v-else class="spotify-playlist-table">
          <button
            v-for="spotifyPlaylist in spotifyPlaylists"
            :key="spotifyPlaylist.id"
            type="button"
            class="spotify-playlist-row"
            :class="{ selected: selectedSpotifyPlaylistId === spotifyPlaylist.id }"
            @click="selectedSpotifyPlaylistId = spotifyPlaylist.id"
          >
            <img
              v-if="spotifyPlaylist.images[0]"
              :src="spotifyPlaylist.images[0].url"
              :alt="spotifyPlaylist.name"
              class="spotify-playlist-image"
            />
            <div v-else class="spotify-playlist-image placeholder">🎵</div>
            <div class="spotify-playlist-meta">
              <div class="spotify-playlist-name">{{ spotifyPlaylist.name }}</div>
              <div class="spotify-playlist-count">{{ spotifyPlaylist.trackCount }} tracks</div>
            </div>
          </button>
        </div>

        <div v-if="isImporting && importProgressText" class="modal-state" role="status" aria-live="polite">
          {{ importProgressText }}
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="btn-secondary"
            @click="isImporting ? cancelImport() : closeSpotifyImportModal()"
          >
            {{ isImporting ? 'Cancel Import' : 'Cancel' }}
          </button>
          <button
            type="button"
            class="btn-import"
            @click="handleImportSelectedPlaylist"
            :disabled="!selectedSpotifyPlaylistId || isImporting || loadingSpotifyPlaylists"
          >
            {{ isImporting ? 'Importing...' : 'Continue' }}
          </button>
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.playlist-list {
  padding: 0 1rem;
  max-width: 800px;
  margin: 0 auto;
}

.action-bar {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.btn-create {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 0.9rem;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  background: var(--color-primary);
  color: var(--color-text-inverted);
  font-weight: 600;
  cursor: pointer;
}

.btn-create:hover {
  background: var(--color-primary-hover);
}

.btn-import {
  padding: 0.6rem 0.9rem;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  background: var(--color-primary);
  color: var(--color-text-inverted);
  font-weight: 600;
  cursor: pointer;
  margin-left: auto;
}

.btn-import:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-import:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

h2 {
  margin-bottom: 1rem;
  color: var(--color-heading);
}

.loading,
.empty {
  padding: 2rem;
  text-align: center;
  color: var(--color-text-light);
}

.error {
  padding: 2rem;
  text-align: center;
  color: var(--color-error); /* Keep specific error color */
}

.playlists {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.playlist-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border); /* Add border for contrast */
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.1s;
}

.playlist-card:hover {
  background: var(--color-background-mute);
  transform: translateX(4px);
}

.playlist-info {
  flex: 1;
}

.playlist-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.25rem;
}

.playlist-info h3 {
  margin: 0;
  font-size: 1.1rem;
  color: var(--color-heading);
}

.spotify-linked-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  border: 1px solid #1db954;
  background: rgba(29, 185, 84, 0.14);
  color: #1db954;
  font-size: 0.75rem;
  font-weight: 600;
}

.description {
  margin: 0 0 0.5rem;
  color: var(--color-text-light);
  font-size: 0.9rem;
}

.meta {
  display: flex;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--color-text-light);
}

.playlist-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-icon {
  padding: 0.5rem;
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 1rem;
  border-radius: 4px;
  transition: background-color 0.2s;
  color: var(--color-text); /* Ensure icon color adapts */
}

.btn-icon:hover {
  background: var(--color-background-mute);
}

.spotify-import-modal h3 {
  margin: 0 0 0.5rem;
  color: var(--color-heading);
}

.modal-subtitle {
  margin: 0 0 1rem;
  color: var(--color-text-light);
  font-size: 0.9rem;
}

.modal-state {
  padding: 1rem 0;
  color: var(--color-text-light);
}

.modal-error {
  padding: 0.75rem;
  border: 1px solid rgba(239, 68, 68, 0.3);
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
  border-radius: 8px;
}

.spotify-playlist-table {
  max-height: 360px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0.5rem 0 1rem;
}

.spotify-playlist-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-background-soft);
  cursor: pointer;
  text-align: left;
}

.spotify-playlist-row:hover {
  border-color: var(--color-border-hover);
  background: var(--color-background-mute);
}

.spotify-playlist-row.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.spotify-playlist-image {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}

.spotify-playlist-image.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-background-mute);
}

.spotify-playlist-meta {
  min-width: 0;
}

.spotify-playlist-name {
  font-weight: 600;
  color: var(--color-heading);
}

.spotify-playlist-count {
  font-size: 0.85rem;
  color: var(--color-text-light);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.btn-secondary {
  padding: 0.6rem 0.9rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-secondary);
  color: var(--color-text);
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-secondary-hover);
}

.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>

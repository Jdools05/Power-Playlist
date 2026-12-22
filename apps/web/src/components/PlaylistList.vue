<!--
  PlaylistList.vue

  Displays all playlists as clean cue-sheet rows with song counts,
  total durations, and quick edit/delete actions.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import Modal from './Modal.vue';
import AppIcon from './AppIcon.vue';
import {
  usePlaylistsStore,
  useSongsStore,
  useAuthStore,
  useSpotifyStore,
  useNotificationsStore,
} from '../stores';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';
import type { Playlist } from '../types';
import type { SpotifyPlaylist, SpotifyTrack } from '@power-playlist/shared';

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

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'edit', playlist: Playlist): void;
  (e: 'select', playlist: Playlist): void;
}>();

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

async function handleDelete(playlist: Playlist) {
  if (playlist.id && confirm(`Delete playlist "${playlist.name}"?`)) {
    await playlistsStore.deletePlaylist(playlist.id);
  }
}

function getSongCount(playlist: Playlist): number {
  if (!playlist.id) return 0;
  return playlistsStore.getPlaylistSongs(playlist.id).length;
}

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
    spotifyPlaylists.value = result.playlists.filter((p) => !linkedSpotifyIds.has(p.id));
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

  const spotifyPlaylist = spotifyPlaylists.value.find(
    (p) => p.id === selectedSpotifyPlaylistId.value
  );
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
        .filter((song) => song.spotifyId)
        .map((song) => [song.spotifyId as string, song])
    );

    let createdSongs = 0;
    let reusedSongs = 0;
    let processed = 0;

    for (const track of spotifyTracks) {
      if (cancelImportRequested.value) {
        break;
      }

      processed += 1;
      importProgressText.value = `Importing ${processed} of ${spotifyTracks.length} tracks...`;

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
        : songsStore.songs.find((song) => song.spotifyId === track.id);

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

    if (authStore.isAuthenticated && createdSongs > 0) {
      importProgressText.value = 'Syncing imported songs...';
      await songsStore.syncToServer();
    }

    const currentSongsBySpotifyId = new Map(
      songsStore.songs
        .filter((song) => song.spotifyId && song.id)
        .map((song) => [song.spotifyId as string, song.id as number])
    );
    const importedSongIds = spotifyTracks
      .map((track) => currentSongsBySpotifyId.get(track.id))
      .filter((id): id is number => typeof id === 'number');

    await playlistsStore.addPlaylist({
      name: spotifyPlaylist.name,
      description: spotifyPlaylist.description ?? undefined,
      spotifyPlaylistId: spotifyPlaylist.id,
      songIds: importedSongIds,
    });

    notificationsStore.showNotification(
      `Imported "${spotifyPlaylist.name}" (${createdSongs} new, ${reusedSongs} existing)`,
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
  <div class="page-shell playlist-list">
    <div class="page-header">
      <div>
        <h1 class="page-title">Playlists</h1>
        <p class="page-subtitle tabular">
          {{ sortedPlaylists.length }}
          {{ sortedPlaylists.length === 1 ? 'playlist' : 'playlists' }} in library
        </p>
      </div>
      <div class="action-bar">
        <button
          v-if="authStore.isAuthenticated && spotifyStore.isConnected"
          type="button"
          class="btn btn-secondary btn-import"
          @click="openSpotifyImportModal"
        >
          <AppIcon name="spotify" :size="16" />
          <span>Import from Spotify</span>
        </button>
        <button type="button" class="btn btn-primary btn-create" @click="emit('create')">
          <AppIcon name="plus" :size="16" />
          <span>New playlist</span>
        </button>
      </div>
    </div>

    <div v-if="playlistsStore.isLoading" class="state-message">
      Loading playlists...
    </div>

    <div v-else-if="playlistsStore.error" class="state-message error-state">
      {{ playlistsStore.error }}
    </div>

    <div v-else-if="sortedPlaylists.length === 0" class="state-message empty">
      <p>No playlists yet. Create one to start building your class set.</p>
      <button type="button" class="btn btn-primary" @click="emit('create')">
        <AppIcon name="plus" :size="16" />
        <span>Create first playlist</span>
      </button>
    </div>

    <div v-else class="playlists" role="list">
      <div
        v-for="playlist in sortedPlaylists"
        :key="playlist.id"
        class="playlist-card"
        role="listitem"
        tabindex="0"
        @click="emit('select', playlist)"
        @keydown.enter="emit('select', playlist)"
        @keydown.space.prevent="emit('select', playlist)"
      >
        <div class="playlist-info">
          <div class="playlist-title-row">
            <h3>{{ playlist.name }}</h3>
            <span
              v-if="playlist.spotifyPlaylistId && showSpotifyIndicators"
              class="spotify-linked-badge"
              :title="`Spotify ID: ${playlist.spotifyPlaylistId}`"
            >
              <AppIcon name="spotify" :size="12" />
              <span>Spotify linked</span>
            </span>
          </div>
          <p v-if="playlist.description" class="description">
            {{ playlist.description }}
          </p>
        </div>

        <div class="playlist-right">
          <div class="playlist-stats tabular">
            <span class="stat-count">
              {{ getSongCount(playlist) }}
              {{ getSongCount(playlist) === 1 ? 'song' : 'songs' }}
            </span>
            <span class="stat-duration mono">{{ getDuration(playlist) }}</span>
          </div>

          <div class="playlist-actions" @click.stop>
            <button
              type="button"
              class="btn-icon"
              title="Edit playlist"
              aria-label="Edit playlist"
              @click="emit('edit', playlist)"
            >
              <AppIcon name="edit" :size="16" />
            </button>
            <button
              type="button"
              class="btn-icon btn-danger"
              title="Delete playlist"
              aria-label="Delete playlist"
              @click="handleDelete(playlist)"
            >
              <AppIcon name="trash" :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <Modal :show="showSpotifyImportModal" @close="closeSpotifyImportModal">
      <div class="spotify-import-modal">
        <h3>Import Spotify playlist</h3>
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
            <div v-else class="spotify-playlist-image placeholder">
              <AppIcon name="music" :size="18" />
            </div>
            <div class="spotify-playlist-meta">
              <div class="spotify-playlist-name">{{ spotifyPlaylist.name }}</div>
              <div class="spotify-playlist-count tabular">
                {{ spotifyPlaylist.trackCount }} tracks
              </div>
            </div>
          </button>
        </div>

        <div
          v-if="isImporting && importProgressText"
          class="modal-state"
          role="status"
          aria-live="polite"
        >
          {{ importProgressText }}
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="isImporting ? cancelImport() : closeSpotifyImportModal()"
          >
            {{ isImporting ? 'Cancel import' : 'Cancel' }}
          </button>
          <button
            type="button"
            class="btn btn-spotify"
            :disabled="!selectedSpotifyPlaylistId || isImporting || loadingSpotifyPlaylists"
            @click="handleImportSelectedPlaylist"
          >
            {{ isImporting ? 'Importing...' : 'Continue' }}
          </button>
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.action-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.error-state {
  color: var(--color-error);
  border-color: var(--color-error-border);
  background-color: var(--color-error-soft);
}

.playlists {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.playlist-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.95rem 1.15rem;
  cursor: pointer;
  border-bottom: 1px solid var(--color-border);
  transition: background-color 0.15s ease;
}

.playlist-card:last-child {
  border-bottom: none;
}

.playlist-card:hover {
  background-color: var(--color-background-subtle);
}

.playlist-card:focus-visible {
  outline-offset: -2px;
}

.playlist-info {
  flex: 1;
  min-width: 0;
}

.playlist-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.playlist-info h3 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
}

.description {
  margin: 0.2rem 0 0;
  color: var(--color-text-light);
  font-size: 0.875rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.playlist-right {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  flex-shrink: 0;
}

.playlist-stats {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  font-size: 0.875rem;
}

.stat-count {
  color: var(--color-text-light);
  min-width: 60px;
  text-align: right;
}

.stat-duration {
  color: var(--color-heading);
  font-weight: 500;
  min-width: 48px;
  text-align: right;
}

.playlist-actions {
  display: flex;
  align-items: center;
  gap: 0.15rem;
}

.spotify-import-modal h3 {
  margin: 0 0 0.35rem;
  font-size: 1.15rem;
  color: var(--color-heading);
  padding-right: 2rem;
}

.modal-subtitle {
  margin: 0 0 1rem;
  color: var(--color-text-light);
  font-size: 0.875rem;
}

.modal-state {
  padding: 1rem 0;
  color: var(--color-text-light);
  font-size: 0.875rem;
}

.modal-error {
  padding: 0.75rem;
  border: 1px solid var(--color-error-border);
  background-color: var(--color-error-soft);
  color: var(--color-error);
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
}

.spotify-playlist-table {
  max-height: 360px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  margin: 0.5rem 0 1rem;
}

.spotify-playlist-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.65rem 0.75rem;
  border: none;
  border-bottom: 1px solid var(--color-border);
  background-color: var(--color-surface);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease;
}

.spotify-playlist-row:last-child {
  border-bottom: none;
}

.spotify-playlist-row:hover {
  background-color: var(--color-background-subtle);
}

.spotify-playlist-row.selected {
  background-color: var(--color-primary-soft);
}

.spotify-playlist-image {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-xs);
  object-fit: cover;
  flex-shrink: 0;
}

.spotify-playlist-image.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-background-mute);
  color: var(--color-text-light);
}

.spotify-playlist-meta {
  min-width: 0;
}

.spotify-playlist-name {
  font-weight: 600;
  color: var(--color-heading);
  font-size: 0.9375rem;
}

.spotify-playlist-count {
  font-size: 0.8125rem;
  color: var(--color-text-light);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1rem;
}

@media (max-width: 640px) {
  .playlist-card {
    flex-direction: column;
    align-items: stretch;
    gap: 0.6rem;
    padding: 0.9rem 1rem;
  }

  .playlist-right {
    justify-content: space-between;
    gap: 0.75rem;
  }

  .stat-count,
  .stat-duration {
    min-width: auto;
    text-align: left;
  }

  .action-bar {
    width: 100%;
  }

  .action-bar .btn {
    flex: 1;
  }
}
</style>

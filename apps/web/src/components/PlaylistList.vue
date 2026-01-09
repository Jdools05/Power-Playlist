<!--
  PlaylistList.vue
  
  Displays a list of all playlists with options to edit, delete,
  or view playlist details. Emits events for parent handling.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { usePlaylistsStore } from '../stores';
import type { Playlist } from '../types';

// Store references
const playlistsStore = usePlaylistsStore();

// Events emitted to parent component
const emit = defineEmits<{
  (e: 'edit', playlist: Playlist): void;
  (e: 'select', playlist: Playlist): void;
}>();

// Computed list of playlists sorted by most recently updated
const sortedPlaylists = computed(() => {
  return [...playlistsStore.playlists].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
});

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
</script>

<template>
  <div class="playlist-list">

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
          <h3>{{ playlist.name }}</h3>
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
  </div>
</template>

<style scoped>
.playlist-list {
  padding: 0 1rem;
  max-width: 800px;
  margin: 0 auto;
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

.playlist-info h3 {
  margin: 0 0 0.25rem;
  font-size: 1.1rem;
  color: var(--color-heading);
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
</style>

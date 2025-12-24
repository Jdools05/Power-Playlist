<!--
  PlaylistDetail.vue
  
  Shows detailed view of a playlist with its songs.
  Allows adding/removing songs from the playlist.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { usePlaylistsStore, useSongsStore, useClassesStore } from '../stores';
import type { Playlist, Song } from '../types';

// Props
const props = defineProps<{
  playlist: Playlist;
}>();

// Events
const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'add-song'): void;
}>();

const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const classesStore = useClassesStore();

// Get songs in this playlist
const playlistSongs = computed(() => {
  return playlistsStore.getPlaylistSongs(props.playlist.id!);
});

// Get available songs not in the playlist
const availableSongs = computed(() => {
  return songsStore.songs.filter(
    song => song.id && !props.playlist.songIds.includes(song.id)
  );
});

// Total duration
const totalDuration = computed(() => {
  if (!props.playlist.id) return '0:00';
  return playlistsStore.formatPlaylistDuration(props.playlist.id);
});

/**
 * Get class names for a song.
 */
function getClassNames(song: Song): string {
  return song.classIds
    .map(id => classesStore.getClassById(id)?.name)
    .filter(Boolean)
    .join(', ') || 'No classes';
}

/**
 * Add a song to the playlist.
 */
async function addToPlaylist(songId: number) {
  if (props.playlist.id) {
    await playlistsStore.addSongToPlaylist(props.playlist.id, songId);
  }
}

/**
 * Remove a song from the playlist.
 */
async function removeFromPlaylist(songId: number) {
  if (props.playlist.id) {
    await playlistsStore.removeSongFromPlaylist(props.playlist.id, songId);
  }
}
</script>

<template>
  <div class="playlist-detail">
    <!-- Header -->
    <div class="header">
      <button class="btn-back" @click="emit('back')">
        ← Back
      </button>
      <div class="header-info">
        <h2>{{ playlist.name }}</h2>
        <p v-if="playlist.description" class="description">
          {{ playlist.description }}
        </p>
        <div class="meta">
          <span>{{ playlistSongs.length }} songs</span>
          <span>•</span>
          <span>{{ totalDuration }}</span>
        </div>
      </div>
    </div>

    <!-- Songs in Playlist -->
    <section class="section">
      <h3>Songs in Playlist</h3>
      
      <div v-if="playlistSongs.length === 0" class="empty">
        <p>No songs in this playlist yet.</p>
      </div>
      
      <div v-else class="song-list">
        <div
          v-for="(song, index) in playlistSongs"
          :key="song.id"
          class="song-item"
        >
          <span class="song-number">{{ index + 1 }}</span>
          <div class="song-info">
            <span class="song-name">{{ song.name }}</span>
            <span class="song-meta">
              {{ songsStore.formatDuration(song.durationSeconds) }}
              • {{ getClassNames(song) }}
            </span>
          </div>
          <button
            class="btn-icon btn-remove"
            @click="removeFromPlaylist(song.id!)"
            title="Remove from playlist"
          >
            ✕
          </button>
        </div>
      </div>
    </section>

    <!-- Add Songs Section -->
    <section class="section">
      <div class="section-header">
        <h3>Add Songs</h3>
        <button class="btn btn-small" @click="emit('add-song')">
          + New Song
        </button>
      </div>
      
      <div v-if="availableSongs.length === 0" class="empty">
        <p>All songs are already in this playlist, or no songs exist.</p>
      </div>
      
      <div v-else class="song-list available">
        <div
          v-for="song in availableSongs"
          :key="song.id"
          class="song-item"
        >
          <div class="song-info">
            <span class="song-name">{{ song.name }}</span>
            <span class="song-meta">
              {{ songsStore.formatDuration(song.durationSeconds) }}
              • {{ getClassNames(song) }}
            </span>
          </div>
          <button
            class="btn-icon btn-add"
            @click="addToPlaylist(song.id!)"
            title="Add to playlist"
          >
            +
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.playlist-detail {
  padding: 1rem;
}

/* Header */
.header {
  margin-bottom: 2rem;
}

.btn-back {
  padding: 0.5rem 1rem;
  margin-bottom: 1rem;
  background: transparent;
  border: 1px solid #ddd;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.btn-back:hover {
  background: #f5f5f5;
}

.header-info h2 {
  margin: 0 0 0.5rem;
  color: #2c3e50;
}

.header-info .description {
  margin: 0 0 0.5rem;
  color: #666;
}

.header-info .meta {
  display: flex;
  gap: 0.5rem;
  color: #888;
  font-size: 0.9rem;
}

/* Sections */
.section {
  margin-bottom: 2rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section h3 {
  margin: 0 0 1rem;
  color: #2c3e50;
  font-size: 1.1rem;
}

.section-header h3 {
  margin-bottom: 0;
}

.empty {
  padding: 1.5rem;
  text-align: center;
  color: #888;
  background: #f8f9fa;
  border-radius: 8px;
}

/* Song list */
.song-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.song-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.song-item:hover {
  background: #e9ecef;
}

.song-number {
  width: 24px;
  text-align: center;
  color: #888;
  font-weight: 500;
}

.song-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.song-name {
  font-weight: 500;
  color: #2c3e50;
}

.song-meta {
  font-size: 0.85rem;
  color: #888;
}

/* Buttons */
.btn {
  padding: 0.5rem 1rem;
  background: #3498db;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.btn:hover {
  background: #2980b9;
}

.btn-small {
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
}

.btn-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-size: 1rem;
  transition: background-color 0.2s;
}

.btn-add {
  color: #27ae60;
  font-size: 1.2rem;
  font-weight: bold;
}

.btn-add:hover {
  background: rgba(39, 174, 96, 0.1);
}

.btn-remove {
  color: #e74c3c;
}

.btn-remove:hover {
  background: rgba(231, 76, 60, 0.1);
}

/* Available songs styling */
.song-list.available .song-item {
  background: #fff;
  border: 1px solid #e9ecef;
}

.song-list.available .song-item:hover {
  border-color: #3498db;
}
</style>

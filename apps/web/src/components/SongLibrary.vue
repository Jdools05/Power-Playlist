<!--
  SongLibrary.vue
  
  Component for viewing and managing all songs in the library.
  Allows users to edit and delete songs, and manage tags.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useSongsStore, useClassesStore, useTagsStore } from '../stores';
import type { Song } from '../types';

const emit = defineEmits<{
  (e: 'edit', song: Song): void;
  (e: 'add-song'): void;
  (e: 'manage-tags'): void;
}>();

const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();

const sortedSongs = computed(() => {
  return [...songsStore.songs].sort((a, b) => 
    a.name.localeCompare(b.name)
  );
});

function getClassNames(classIds: number[]): string {
  return classIds
    .map(id => classesStore.classes.find(c => c.id === id)?.name)
    .filter(Boolean)
    .join(', ') || 'No classes';
}

function getTagNames(tagIds: number[]): string {
  if (!tagIds || tagIds.length === 0) return 'No tags';
  return tagIds
    .map(id => tagsStore.tags.find(t => t.id === id)?.name)
    .filter(Boolean)
    .join(', ');
}

async function handleDelete(song: Song) {
  if (!song.id) return;
  
  const confirmed = confirm(
    `Are you sure you want to delete "${song.name}"?\n\n` +
    'This will also remove it from all playlists and delete its choreographies.'
  );
  
  if (confirmed) {
    await songsStore.deleteSong(song.id);
  }
}
</script>

<template>
  <div class="song-library">
    <div class="header">
      <h2>Song Library</h2>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="emit('manage-tags')">
          🏷️ Manage Tags
        </button>
        <button class="btn btn-primary" @click="emit('add-song')">
          + Add Song
        </button>
      </div>
    </div>

    <div v-if="songsStore.isLoading" class="loading">
      Loading songs...
    </div>

    <div v-else-if="sortedSongs.length === 0" class="empty-state">
      <p>No songs in your library yet.</p>
      <button class="btn btn-primary" @click="emit('add-song')">
        + Add Your First Song
      </button>
    </div>

    <div v-else class="song-list">
      <div
        v-for="song in sortedSongs"
        :key="song.id"
        class="song-card"
      >
        <div class="song-info">
          <h3 class="song-name">{{ song.name }}</h3>
          <div class="song-meta">
            <span class="duration">
              ⏱️ {{ songsStore.formatDuration(song.durationSeconds) }}
            </span>
            <span class="classes">
              📚 {{ getClassNames(song.classIds) }}
            </span>
            <span class="tags">
              🏷️ {{ getTagNames(song.tagIds) }}
            </span>
          </div>
        </div>
        <div class="song-actions">
          <button
            class="btn-icon"
            title="Edit song"
            @click="emit('edit', song)"
          >
            ✏️
          </button>
          <button
            class="btn-icon btn-danger"
            title="Delete song"
            @click="handleDelete(song)"
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.song-library {
  padding: 1rem;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.header h2 {
  margin: 0;
  color: #2c3e50;
}

.header-actions {
  display: flex;
  gap: 0.5rem;
}

.loading {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.empty-state p {
  margin-bottom: 1.5rem;
}

.song-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.song-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  transition: box-shadow 0.2s, border-color 0.2s;
}

.song-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border-color: #3498db;
}

.song-info {
  flex: 1;
  min-width: 0;
}

.song-name {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
  color: #2c3e50;
}

.song-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.85rem;
  color: #666;
}

.song-meta span {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.song-actions {
  display: flex;
  gap: 0.5rem;
  margin-left: 1rem;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
  white-space: nowrap;
}

.btn-primary {
  background: #3498db;
  color: white;
}

.btn-primary:hover {
  background: #2980b9;
}

.btn-secondary {
  background: #e9ecef;
  color: #495057;
}

.btn-secondary:hover {
  background: #dee2e6;
}

.btn-icon {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.btn-icon:hover {
  background: #f0f0f0;
}

.btn-icon.btn-danger:hover {
  background: #fee;
}

@media (max-width: 600px) {
  .song-meta {
    flex-direction: column;
    gap: 0.25rem;
  }
  
  .header {
    flex-direction: column;
    align-items: stretch;
  }
  
  .header-actions {
    width: 100%;
    justify-content: stretch;
  }
  
  .header-actions .btn {
    flex: 1;
  }
}
</style>

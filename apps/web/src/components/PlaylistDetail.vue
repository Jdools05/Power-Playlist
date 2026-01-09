<!--
  PlaylistDetail.vue
  
  Shows detailed view of a playlist with its songs.
  Allows adding/removing songs from the playlist.
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import draggable from 'vuedraggable';
import { usePlaylistsStore, useSongsStore, useClassesStore, useTagsStore } from '../stores';
import type { Playlist, Song, Tag, WeightCategory } from '@power-playlist/shared';
import SongFilter from './SongFilter.vue';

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
const tagsStore = useTagsStore();

const selectedSongs = ref<number[]>([]);

// Get songs in this playlist
const playlistSongs = computed(() => {
  return playlistsStore.getPlaylistSongs(props.playlist.id!);
});

// Draggable songs list
const draggableSongs = ref<Song[]>([]);
const isDragging = ref(false);

watch(
  playlistSongs,
  newSongs => {
    if (!isDragging.value) {
      draggableSongs.value = [...newSongs];
    }
  },
  { immediate: true }
);

/**
 * Handle song reordering.
 */
async function onDragEnd() {
  if (props.playlist.id) {
    const newSongIds = draggableSongs.value.map(s => s.id!);
    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
  }
  isDragging.value = false;
}

function onDragStart() {
  isDragging.value = true;
}

/**
 * Move selected songs to the top of the playlist.
 */
async function snapToTop() {
  if (props.playlist.id && selectedSongs.value.length > 0) {
    const currentSongIds = draggableSongs.value.map(s => s.id!);
    
    const selectedIds = new Set(selectedSongs.value);
    
    const snappedSongs = currentSongIds.filter(id => selectedIds.has(id));
    const remainingSongs = currentSongIds.filter(id => !selectedIds.has(id));
    
    const newSongIds = [...snappedSongs, ...remainingSongs];
    
    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
    
    selectedSongs.value = [];
  }
}

// Select all songs
const selectAll = computed({
  get: () =>
    playlistSongs.value.length > 0 &&
    selectedSongs.value.length === playlistSongs.value.length,
  set: value => {
    if (value) {
      selectedSongs.value = playlistSongs.value.map(s => s.id!);
    } else {
      selectedSongs.value = [];
    }
  },
});

// Get available songs not in the playlist
const availableSongs = computed(() => {
  const songIdsInPlaylist = new Set(playlistSongs.value.map(s => s.id));
  return songsStore.songs.filter(
    song => song.id && !songIdsInPlaylist.has(song.id) && !song.deletedAt
  );
});

const filteredAvailableSongs = ref<Song[]>([]);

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

function getWeightClass(category: WeightCategory | undefined) {
  if (!category) return '';
  switch (category) {
    case 'light': return 'weight-light';
    case 'normal': return 'weight-normal';
    case 'heavy': return 'weight-heavy';
    default: return '';
  }
}

function getTags(tagIds: number[]): Tag[] {
  if (!tagIds) return [];
  return tagIds
    .map(id => tagsStore.tags.find(t => t.id === id))
    .filter(Boolean) as Tag[];
}

function capitalize(str: string | undefined) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const songsToAdd = ref<number[]>([]);

/**
 * Add selected songs to the playlist.
 */
async function addSelectedToPlaylist() {
  if (props.playlist.id && songsToAdd.value.length > 0) {
    await playlistsStore.addSongsToPlaylist(props.playlist.id, songsToAdd.value);
    songsToAdd.value = [];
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

/**
 * Remove selected songs from the playlist.
 */
async function removeSelectedFromPlaylist() {
  if (props.playlist.id && selectedSongs.value.length > 0) {
    for (const songId of selectedSongs.value) {
      await playlistsStore.removeSongFromPlaylist(props.playlist.id, songId);
    }
    selectedSongs.value = [];
  }
}

defineExpose({
  selectedSongs,
  draggableSongs,
  onDragEnd,
});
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

      <!-- Actions bar -->
      <div class="actions-bar">
        <div class="button-group">
          <button
            class="btn btn-primary"
            @click="snapToTop"
            :disabled="selectedSongs.length === 0"
          >
            Snap to Top
          </button>
          <button
            class="btn btn-danger"
            @click="removeSelectedFromPlaylist"
            :disabled="selectedSongs.length === 0"
          >
            Remove Selected
          </button>
        </div>
        <div class="selection-controls">
          <input type="checkbox" id="select-all" v-model="selectAll" />
          <label for="select-all">Select All</label>
        </div>
      </div>
      
      <div v-if="playlistSongs.length === 0" class="empty">
        <p>No songs in this playlist yet.</p>
      </div>
      
      <draggable
        v-else
        v-model="draggableSongs"
        class="song-list"
        item-key="id"
        handle=".handle"
        @start="onDragStart"
        @end="onDragEnd"
      >
        <template #item="{ element: song, index }">
          <div
            class="song-item"
            :class="{ selected: selectedSongs.includes(song.id!) }"
            @click="() => {
              const idx = selectedSongs.indexOf(song.id!);
              if (idx > -1) {
                selectedSongs.splice(idx, 1);
              } else {
                selectedSongs.push(song.id!);
              }
            }"
          >
            <div class="handle" @click.stop>⠿</div>
            <span class="song-number">{{ index + 1 }}</span>
            <div class="song-info">
              <span class="song-name">{{ song.name }}</span>
              <div class="song-meta">
                <span>
                  ⏱️ {{ songsStore.formatDuration(song.durationSeconds) }}
                </span>
                <span
                  v-if="song.usesWeights"
                  class="weights"
                  :class="getWeightClass(song.weightCategory)"
                >
                  🏋️ {{ capitalize(song.weightCategory) }}
                </span>
                <span class="classes">
                  📚 {{ getClassNames(song) }}
                </span>
                <span class="tags">
                  🏷️
                  <span v-if="getTags(song.tagIds).length === 0">No tags</span>
                  <span
                    v-for="tag in getTags(song.tagIds)"
                    :key="tag.id"
                    class="tag-pill"
                    :style="{ backgroundColor: tag.color }"
                  >
                    {{ tag.name }}
                  </span>
                </span>
              </div>
            </div>
            <button
              class="btn-icon btn-remove"
              @click.stop="removeFromPlaylist(song.id!)"
              title="Remove from playlist"
            >
              ✕
            </button>
          </div>
        </template>
      </draggable>
    </section>

    <!-- Add Songs Section -->
    <section class="section">
      <div class="section-header">
        <h3>Add Songs</h3>
        <div class="button-group">
          <button
            class="btn btn-primary"
            @click="addSelectedToPlaylist"
            :disabled="songsToAdd.length === 0"
          >
            Add Selected
          </button>
          <button class="btn btn-small" @click="emit('add-song')">
            + New Song
          </button>
        </div>
      </div>

      <SongFilter
        :songs="availableSongs"
        @update:filtered-songs="songs => filteredAvailableSongs = songs"
        class="mb-4"
      />
      
      <div v-if="availableSongs.length === 0" class="empty">
        <p>All songs are already in this playlist, or no songs exist.</p>
      </div>

      <div v-else-if="filteredAvailableSongs.length === 0" class="empty">
        <p>No songs match your current filters.</p>
      </div>
      
      <div v-else class="song-list available">
        <div
          v-for="song in filteredAvailableSongs"
          :key="song.id"
          class="song-item"
          :class="{ selected: songsToAdd.includes(song.id!) }"
          @click="() => {
            const idx = songsToAdd.indexOf(song.id!);
            if (idx > -1) {
              songsToAdd.splice(idx, 1);
            } else {
              songsToAdd.push(song.id!);
            }
          }"
        >
          <div class="song-info">
            <span class="song-name">{{ song.name }}</span>
            <div class="song-meta">
              <span>
                ⏱️ {{ songsStore.formatDuration(song.durationSeconds) }}
              </span>
              <span
                v-if="song.usesWeights"
                class="weights"
                :class="getWeightClass(song.weightCategory)"
              >
                🏋️ {{ capitalize(song.weightCategory) }}
              </span>
              <span class="classes">
                📚 {{ getClassNames(song) }}
              </span>
              <span class="tags">
                🏷️
                <span v-if="getTags(song.tagIds).length === 0">No tags</span>
                <span
                  v-for="tag in getTags(song.tagIds)"
                  :key="tag.id"
                  class="tag-pill"
                  :style="{ backgroundColor: tag.color }"
                >
                  {{ tag.name }}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.playlist-detail {
  padding: 0 1rem;
}

/* Header */
.header {
  margin-bottom: 2rem;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
}

.btn-back {
  padding: 0.5rem 1rem;
  margin-bottom: 1rem;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
  color: var(--color-text);
}

.btn-back:hover {
  background: var(--color-background-mute);
}

.header-info h2 {
  margin: 0 0 0.5rem;
  color: var(--color-heading);
}

.header-info .description {
  margin: 0 0 0.5rem;
  color: var(--color-text-light);
}

.header-info .meta {
  display: flex;
  gap: 0.5rem;
  color: var(--color-text-light);
  font-size: 0.9rem;
}

/* Sections */
.section {
  margin-bottom: 2rem;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section h3 {
  margin: 0 0 1rem;
  color: var(--color-heading);
  font-size: 1.1rem;
}

.section-header h3 {
  margin-bottom: 0;
}

.button-group {
  display: flex;
  gap: 0.5rem;
}

.empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--color-text-light);
  background: var(--color-background-soft);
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
  background: var(--color-background-soft);
  border: 1px solid var(--color-border); /* Added border */
  border-radius: 6px;
  transition: background-color 0.2s;
  color: var(--color-text);
  cursor: pointer;
}

.song-item:hover {
  background: var(--color-background-mute);
}

.song-item.selected {
  background-color: var(--color-primary);
  border: 3px solid var(--color-primary-hover);
}

.song-item.selected .song-name {
  color: var(--color-text-inverted);
  font-weight: 600;
}

.song-item.selected .song-meta {
  color: var(--color-text-inverted);
}

.song-item.selected .song-number {
  color: var(--color-text-inverted);
}

.handle {
  cursor: grab;
  font-size: 1.2rem;
  color: var(--color-text-light);
}

.handle:active {
  cursor: grabbing;
}

.song-number {
  width: 24px;
  text-align: center;
  color: var(--color-text-light);
  font-weight: 500;
}

.song-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.song-name {
  font-weight: 500;
  color: var(--color-heading);
}

.song-meta {
  font-size: 0.85rem;
  color: var(--color-text-light);
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
}

.song-meta span {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.song-meta .tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

.tag-pill {
  padding: 0.25rem 0.6rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-inverted);
  display: inline-flex;
  align-items: center;
  text-shadow: 1px 1px 2px rgba(0,0,0,0.2);
}

.weights.weight-light {
  font-weight: bold;
  color: var(--color-success);
}
.weights.weight-normal {
  font-weight: bold;
  color: var(--color-warning);
}
.weights.weight-heavy {
  font-weight: bold;
  color: var(--color-error);
}

/* Actions */
.actions-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding: 0.75rem;
  background-color: var(--color-background-soft);
  border-radius: 8px;
}

.actions-bar .button-group {
  display: flex;
  gap: 0.5rem;
}

.selection-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.selection-controls label {
  font-size: 0.9rem;
  color: var(--color-text);
}

/* Buttons */
.btn {
  padding: 0.5rem 1rem;
  background: var(--color-primary);
  color: var(--color-text-inverted);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.btn:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn:disabled {
  background-color: var(--color-background-mute);
  color: var(--color-text-light);
  cursor: not-allowed;
}

.btn-danger {
  background-color: var(--color-error);
}

.btn-danger:hover:not(:disabled) {
  background-color: var(--color-error); /* already a darker version, so use the same variable */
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
  color: var(--color-success);
  font-size: 1.2rem;
  font-weight: bold;
}

.btn-add:hover {
  background: var(--color-background-mute);
}

.btn-remove {
  color: var(--color-error);
}

.btn-remove:hover {
  background: var(--color-background-mute);
}

/* Available songs styling */
.song-list.available .song-item {
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
}

.song-list.available .song-item:hover {
  border-color: var(--color-primary);
}

.song-list.available .song-item.selected {
  background-color: var(--color-primary);
  border: 3px solid var(--color-primary-hover);
}

.song-list.available .song-item.selected .song-name {
  color: var(--color-text-inverted);
  font-weight: 600;
}

.song-list.available .song-item.selected .song-meta {
  color: var(--color-text-inverted);
}

.song-list.available .song-item.selected .song-meta span {
  color: var(--color-text-inverted);
}

/* Dark mode override for selected items - more subtle */
html.dark .song-list.available .song-item.selected {
  background-color: rgba(52, 152, 219, 0.3);
  border: 3px solid var(--color-primary);
}

html.dark .song-list.available .song-item.selected .song-name {
  color: var(--color-heading);
  font-weight: 600;
}

html.dark .song-list.available .song-item.selected .song-meta {
  color: var(--color-text);
}

html.dark .song-list.available .song-item.selected .song-meta span {
  color: var(--color-text);
}

.song-list.available .song-info {
  flex: 1;
  min-width: 0;
}
</style>

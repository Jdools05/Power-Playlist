<!--
  SongLibrary.vue
  
  Component for viewing and managing all songs in the library.
  Allows users to edit and delete songs, and manage tags.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSongsStore, useClassesStore, useTagsStore, useAuthStore, useSpotifyStore, useNotificationsStore } from '../stores';
import type { Song, WeightCategory, Tag } from 'shared';
import SongFilter from './SongFilter.vue';
import BulkSongEditModal from './BulkSongEditModal.vue';
import type { BulkSongEditInput } from '../stores/songsStore';

const emit = defineEmits<{
  (e: 'edit', song: Song): void;
  (e: 'add-song'): void;
  (e: 'manage-tags'): void;
}>();

const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const authStore = useAuthStore();
const spotifyStore = useSpotifyStore();
const notificationsStore = useNotificationsStore();

const filteredSongs = ref<Song[]>([]);
const isBulkEditMode = ref(false);
const selectedSongIds = ref<number[]>([]);
const showBulkEditModal = ref(false);
const isBulkUpdating = ref(false);

const sortedSongs = computed(() => {
  return [...filteredSongs.value].sort((a, b) => 
    a.name.localeCompare(b.name)
  );
});

const showSpotifyIndicators = computed(
  () => authStore.isAuthenticated && spotifyStore.isConnected
);

const selectedSongCount = computed(() => selectedSongIds.value.length);
const visibleSongIds = computed(() =>
  sortedSongs.value
    .map(song => song.id)
    .filter((id): id is number => typeof id === 'number')
);
const allVisibleSelected = computed(() =>
  visibleSongIds.value.length > 0 &&
  visibleSongIds.value.every(id => selectedSongIds.value.includes(id))
);

function getWeightClass(category: WeightCategory | undefined) {
  if (!category) return '';
  switch (category) {
    case 'light': return 'weight-light';
    case 'normal': return 'weight-normal';
    case 'heavy': return 'weight-heavy';
    default: return '';
  }
}

function getClassNames(classIds: number[]): string {
  return classIds
    .map(id => classesStore.classes.find(c => c.id === id)?.name)
    .filter(Boolean)
    .join(', ') || 'No classes';
}

function getTags(tagIds: number[]): Tag[] {
  if (!tagIds) return [];
  return tagIds
    .map(id => tagsStore.tags.find(t => t.id === id))
    .filter(Boolean) as Tag[];
}

async function handleDelete(song: Song) {
  if (!song.id) return;
  
  const confirmed = confirm(
    `Are you sure you want to delete "${song.name}"?\n\n` +
    'This will also remove it from all playlists.'
  );
  
  if (confirmed) {
    await songsStore.deleteSong(song.id);
  }
}

function capitalize(str: string | undefined) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function toggleBulkEditMode() {
  if (isBulkEditMode.value) {
    isBulkEditMode.value = false;
    selectedSongIds.value = [];
    showBulkEditModal.value = false;
    return;
  }

  isBulkEditMode.value = true;
}

function isSongSelected(song: Song): boolean {
  if (!song.id) return false;
  return selectedSongIds.value.includes(song.id);
}

function toggleSongSelection(song: Song) {
  if (!song.id) return;

  const index = selectedSongIds.value.indexOf(song.id);
  if (index === -1) {
    selectedSongIds.value.push(song.id);
  } else {
    selectedSongIds.value.splice(index, 1);
  }
}

function toggleSelectAllVisibleSongs() {
  if (allVisibleSelected.value) {
    const visibleIds = new Set(visibleSongIds.value);
    selectedSongIds.value = selectedSongIds.value.filter(id => !visibleIds.has(id));
    return;
  }

  const selectedSet = new Set(selectedSongIds.value);
  for (const id of visibleSongIds.value) {
    selectedSet.add(id);
  }
  selectedSongIds.value = Array.from(selectedSet);
}

function openBulkEditModal() {
  if (selectedSongCount.value === 0) return;
  showBulkEditModal.value = true;
}

function closeBulkEditModal() {
  if (isBulkUpdating.value) return;
  showBulkEditModal.value = false;
}

async function applyBulkEdit(payload: BulkSongEditInput) {
  if (selectedSongCount.value === 0) return;

  const count = selectedSongCount.value;
  isBulkUpdating.value = true;

  try {
    await songsStore.bulkEditSongs(selectedSongIds.value, payload);
    notificationsStore.showNotification(
      `Updated ${count} song${count === 1 ? '' : 's'} successfully`,
      'success'
    );
    showBulkEditModal.value = false;
    isBulkEditMode.value = false;
    selectedSongIds.value = [];
  } catch (error) {
    console.error('Failed to bulk edit songs:', error);
    notificationsStore.showNotification('Failed to bulk edit songs. Please try again.', 'error');
  } finally {
    isBulkUpdating.value = false;
  }
}
</script>

<template>
  <div class="song-library">
    <div class="header">
      <h2>Song Library</h2>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="toggleBulkEditMode">
          {{ isBulkEditMode ? 'Done Bulk Edit' : 'Bulk Edit Songs' }}
        </button>
        <button
          v-if="isBulkEditMode"
          class="btn btn-secondary"
          :disabled="visibleSongIds.length === 0"
          @click="toggleSelectAllVisibleSongs"
        >
          {{ allVisibleSelected ? 'Deselect Visible' : 'Select Visible' }}
        </button>
        <button
          v-if="isBulkEditMode"
          class="btn btn-primary"
          :disabled="selectedSongCount === 0"
          @click="openBulkEditModal"
        >
          Edit Selected ({{ selectedSongCount }})
        </button>
        <button class="btn btn-secondary" @click="emit('manage-tags')">
          🏷️ Manage Tags
        </button>
        <button class="btn btn-primary" @click="emit('add-song')">
          + Add Song
        </button>
      </div>
    </div>

    <SongFilter
      :songs="songsStore.songs"
      @update:filtered-songs="songs => filteredSongs = songs"
    />

    <div v-if="songsStore.isLoading" class="loading">
      Loading songs...
    </div>

    <div v-else-if="songsStore.songs.length === 0" class="empty-state">
      <p>No songs in your library yet.</p>
      <button class="btn btn-primary" @click="emit('add-song')">
        + Add Your First Song
      </button>
    </div>
    
    <div v-else-if="sortedSongs.length === 0" class="empty-state">
      <p>No songs match your current filters.</p>
    </div>

    <div v-else class="song-list">
      <div
        v-for="song in sortedSongs"
        :key="song.id"
        class="song-card"
        :class="{
          'bulk-mode': isBulkEditMode,
          'bulk-selected': isSongSelected(song)
        }"
      >
        <label v-if="isBulkEditMode" class="bulk-checkbox">
          <input
            type="checkbox"
            :checked="isSongSelected(song)"
            @change="toggleSongSelection(song)"
          />
        </label>

        <div v-if="song.albumArtUrl" class="song-album-art">
          <img :src="song.albumArtUrl" :alt="song.name" />
        </div>
        <div v-else class="song-album-art-placeholder">
          🎵
        </div>
        
        <div class="song-info">
          <div class="song-title-row">
            <h3 class="song-name">{{ song.name }}</h3>
            <span
              v-if="song.spotifyId && showSpotifyIndicators"
              class="spotify-link"
              :title="`Spotify ID: ${song.spotifyId}`"
            >
              🎧 Spotify linked
            </span>
          </div>
          <div class="song-meta">
            <span class="duration">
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
              📚 {{ getClassNames(song.classIds) }}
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
        <div v-if="!isBulkEditMode" class="song-actions">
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

    <BulkSongEditModal
      :show="showBulkEditModal"
      :selected-count="selectedSongCount"
      :is-submitting="isBulkUpdating"
      @close="closeBulkEditModal"
      @apply="applyBulkEdit"
    />
  </div>
</template>

<style scoped>
.song-library {
  padding: 0 1rem;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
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
  color: var(--color-heading);
}

.header-actions {
  display: flex;
  gap: 0.5rem;
}

.loading {
  text-align: center;
  padding: 3rem;
  color: var(--color-text-light);
}

.empty-state {
  text-align: center;
  padding: 3rem;
  color: var(--color-text-light);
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
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  transition: box-shadow 0.2s, border-color 0.2s;
  gap: 1rem;
}

.song-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); /* This shadow works for both modes */
  border-color: var(--color-primary);
}

.song-card.bulk-mode {
  align-items: center;
}

.song-card.bulk-selected {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.bulk-checkbox {
  display: flex;
  align-items: center;
}

.bulk-checkbox input {
  width: 18px;
  height: 18px;
  cursor: pointer;
}

.song-album-art {
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 6px;
  overflow: hidden;
}

.song-album-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.song-album-art-placeholder {
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 6px;
  background-color: var(--color-background-mute);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
}

.song-info {
  flex: 1;
  min-width: 0;
}

.song-name {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
  color: var(--color-heading);
}

.song-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.5rem;
}

.song-title-row .song-name {
  margin: 0;
}

.song-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.85rem;
  color: var(--color-text-light);
}

.song-meta span {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.spotify-link {
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  border: 1px solid #1db954;
  background: rgba(29, 185, 84, 0.14);
  color: #1db954;
  font-size: 0.75rem;
  font-weight: 600;
}

.tag-pill {
  padding: 0.25rem 0.6rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-inverted);
  margin-left: 0.25rem;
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
  background: var(--color-primary);
  color: var(--color-text-inverted);
}

.btn-primary:hover {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-text);
}

.btn-secondary:hover {
  background: var(--color-secondary-hover);
}

.btn-icon {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 4px;
  transition: background-color 0.2s;
  color: var(--color-text); /* Ensure icon color adapts */
}

.btn-icon:hover {
  background: var(--color-background-mute);
}

.btn-icon.btn-danger:hover {
  background: var(--color-primary-soft);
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

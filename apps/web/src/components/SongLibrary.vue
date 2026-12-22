<!--
  SongLibrary.vue

  View and manage all songs in the library with filtering and bulk editing.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  useSongsStore,
  useClassesStore,
  useTagsStore,
  useAuthStore,
  useSpotifyStore,
  useNotificationsStore,
} from '../stores';
import type { Song, WeightCategory, Tag } from 'shared';
import SongFilter from './SongFilter.vue';
import BulkSongEditModal from './BulkSongEditModal.vue';
import AppIcon from './AppIcon.vue';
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
  return [...filteredSongs.value].sort((a, b) => a.name.localeCompare(b.name));
});

const showSpotifyIndicators = computed(
  () => authStore.isAuthenticated && spotifyStore.isConnected
);

const selectedSongCount = computed(() => selectedSongIds.value.length);
const visibleSongIds = computed(() =>
  sortedSongs.value
    .map((song) => song.id)
    .filter((id): id is number => typeof id === 'number')
);
const allVisibleSelected = computed(
  () =>
    visibleSongIds.value.length > 0 &&
    visibleSongIds.value.every((id) => selectedSongIds.value.includes(id))
);

function getWeightClass(category: WeightCategory | undefined) {
  if (!category) return '';
  switch (category) {
    case 'light':
      return 'weight-light';
    case 'normal':
      return 'weight-normal';
    case 'heavy':
      return 'weight-heavy';
    default:
      return '';
  }
}

function getClassNames(classIds: number[]): string {
  return (
    classIds
      .map((id) => classesStore.classes.find((c) => c.id === id)?.name)
      .filter(Boolean)
      .join(', ') || 'No classes'
  );
}

function getTags(tagIds: number[]): Tag[] {
  if (!tagIds) return [];
  return tagIds
    .map((id) => tagsStore.tags.find((t) => t.id === id))
    .filter(Boolean) as Tag[];
}

async function handleDelete(song: Song) {
  if (!song.id) return;

  const confirmed = confirm(
    `Delete "${song.name}"?\n\nThis will also remove it from all playlists.`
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
    selectedSongIds.value = selectedSongIds.value.filter((id) => !visibleIds.has(id));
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
  <div class="page-shell song-library">
    <div class="page-header">
      <div>
        <h1 class="page-title">Song library</h1>
        <p class="page-subtitle tabular">
          {{ sortedSongs.length }} of {{ songsStore.songs.length }}
          {{ songsStore.songs.length === 1 ? 'song' : 'songs' }}
        </p>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="btn btn-secondary"
          @click="toggleBulkEditMode"
        >
          {{ isBulkEditMode ? 'Done Bulk Edit' : 'Bulk Edit Songs' }}
        </button>
        <button
          v-if="isBulkEditMode"
          type="button"
          class="btn btn-secondary"
          :disabled="visibleSongIds.length === 0"
          @click="toggleSelectAllVisibleSongs"
        >
          {{ allVisibleSelected ? 'Deselect visible' : 'Select visible' }}
        </button>
        <button
          v-if="isBulkEditMode"
          type="button"
          class="btn btn-primary"
          :disabled="selectedSongCount === 0"
          @click="openBulkEditModal"
        >
          Edit Selected ({{ selectedSongCount }})
        </button>
        <button
          v-if="!isBulkEditMode"
          type="button"
          class="btn btn-secondary"
          @click="emit('manage-tags')"
        >
          <AppIcon name="tag" :size="15" />
          <span>Manage tags</span>
        </button>
        <button
          v-if="!isBulkEditMode"
          type="button"
          class="btn btn-primary"
          @click="emit('add-song')"
        >
          <AppIcon name="plus" :size="16" />
          <span>Add song</span>
        </button>
      </div>
    </div>

    <SongFilter
      :songs="songsStore.songs"
      @update:filtered-songs="(songs) => (filteredSongs = songs)"
    />

    <div v-if="songsStore.isLoading" class="state-message">
      Loading songs...
    </div>

    <div v-else-if="songsStore.songs.length === 0" class="state-message">
      <p>No songs in your library yet.</p>
      <button type="button" class="btn btn-primary" @click="emit('add-song')">
        <AppIcon name="plus" :size="16" />
        <span>Add first song</span>
      </button>
    </div>

    <div v-else-if="sortedSongs.length === 0" class="state-message">
      <p>No songs match your current filters.</p>
    </div>

    <div v-else class="song-list">
      <div
        v-for="song in sortedSongs"
        :key="song.id"
        class="song-card"
        :class="{
          'bulk-mode': isBulkEditMode,
          'bulk-selected': isSongSelected(song),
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
          <AppIcon name="music" :size="17" />
        </div>

        <div class="song-info">
          <div class="song-title-row">
            <h3 class="song-name">{{ song.name }}</h3>
            <span
              v-if="song.spotifyId && showSpotifyIndicators"
              class="spotify-link"
              :title="`Spotify ID: ${song.spotifyId}`"
            >
              <AppIcon name="spotify" :size="11" />
              <span>Spotify linked</span>
            </span>
          </div>
          <div class="song-meta">
            <span
              v-if="song.usesWeights"
              class="meta-item weights"
              :class="getWeightClass(song.weightCategory)"
            >
              <AppIcon name="dumbbell" :size="13" />
              <span>{{ capitalize(song.weightCategory) }}</span>
            </span>
            <span class="meta-item classes">
              {{ getClassNames(song.classIds) }}
            </span>
            <span
              v-for="tag in getTags(song.tagIds)"
              :key="tag.id"
              class="tag-pill"
              :style="{ backgroundColor: tag.color }"
            >
              {{ tag.name }}
            </span>
          </div>
        </div>

        <span class="song-duration mono">
          {{ songsStore.formatDuration(song.durationSeconds) }}
        </span>

        <div v-if="!isBulkEditMode" class="song-actions">
          <button
            type="button"
            class="btn-icon"
            title="Edit song"
            aria-label="Edit song"
            @click="emit('edit', song)"
          >
            <AppIcon name="edit" :size="16" />
          </button>
          <button
            type="button"
            class="btn-icon btn-danger"
            title="Delete song"
            aria-label="Delete song"
            @click="handleDelete(song)"
          >
            <AppIcon name="trash" :size="16" />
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
.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.song-list {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.song-card {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--color-border);
  transition: background-color 0.12s ease;
}

.song-card:last-child {
  border-bottom: none;
}

.song-card:hover {
  background-color: var(--color-background-subtle);
}

.song-card.bulk-selected {
  background-color: var(--color-primary-soft);
}

.bulk-checkbox {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.bulk-checkbox input {
  width: 17px;
  height: 17px;
  cursor: pointer;
  accent-color: var(--color-primary);
}

.song-album-art {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  overflow: hidden;
}

.song-album-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.song-album-art-placeholder {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  background-color: var(--color-background-mute);
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
}

.song-info {
  flex: 1;
  min-width: 0;
}

.song-title-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.song-name {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-heading);
}

.song-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.65rem;
  margin-top: 0.2rem;
  font-size: 0.75rem;
  color: var(--color-text-light);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.weights {
  font-weight: 600;
}

.song-duration {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-heading);
  flex-shrink: 0;
}

.song-actions {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .header-actions {
    width: 100%;
  }

  .header-actions .btn {
    flex: 1;
  }

  .song-card {
    gap: 0.65rem;
    padding: 0.65rem 0.75rem;
  }

  .song-album-art,
  .song-album-art-placeholder {
    width: 38px;
    height: 38px;
  }
}
</style>

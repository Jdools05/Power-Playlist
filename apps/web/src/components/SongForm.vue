<!--
  SongForm.vue

  Form for adding songs to the library manually or from Spotify search.
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  useSongsStore,
  useClassesStore,
  useTagsStore,
  useAuthStore,
  useNotificationsStore,
  useSpotifyStore,
} from '../stores';
import type { WeightCategory } from '@power-playlist/shared';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';
import AppIcon from './AppIcon.vue';

const emit = defineEmits<{
  (e: 'saved'): void;
  (e: 'cancel'): void;
}>();

const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const authStore = useAuthStore();
const notificationsStore = useNotificationsStore();
const spotifyStore = useSpotifyStore();

const SPOTIFY_SEARCH_PAGE_SIZE = 5;
const spotifySearchQuery = ref('');
const spotifySearchResults = ref<any[]>([]);
const spotifySearching = ref(false);
const spotifyError = ref('');
const searchDebounceTimeout = ref<ReturnType<typeof setTimeout> | null>(null);
const searchDebounceMs = 500;
const selectedSpotifyTrack = ref<any | null>(null);
const spotifySearchOffset = ref(0);
const spotifySearchTotal = ref(0);

const canPagePrevious = computed(() => spotifySearchOffset.value > 0);
const canPageNext = computed(
  () => spotifySearchOffset.value + SPOTIFY_SEARCH_PAGE_SIZE < spotifySearchTotal.value
);

const name = ref('');
const durationMinutes = ref(3);
const durationSeconds = ref(30);
const spotifyId = ref('');
const albumArtUrl = ref('');
const selectedClassIds = ref<number[]>([]);
const selectedTagIds = ref<number[]>([]);
const usesWeights = ref(false);
const weightCategory = ref<WeightCategory>('normal');
const isSubmitting = ref(false);
const fromSpotify = ref(false);

const totalDurationSeconds = computed(() => {
  return durationMinutes.value * 60 + durationSeconds.value;
});

watch(spotifySearchQuery, () => {
  if (searchDebounceTimeout.value) {
    clearTimeout(searchDebounceTimeout.value);
  }

  searchDebounceTimeout.value = setTimeout(async () => {
    if (spotifySearchQuery.value.trim()) {
      spotifySearchOffset.value = 0;
      await performSpotifySearch(0);
    } else {
      spotifySearchResults.value = [];
      spotifySearchOffset.value = 0;
      spotifySearchTotal.value = 0;
    }
  }, searchDebounceMs);
});

async function performSpotifySearch(offset: number = spotifySearchOffset.value) {
  spotifySearching.value = true;
  spotifyError.value = '';

  try {
    const result = await spotifyApi.searchTracks(
      spotifySearchQuery.value,
      SPOTIFY_SEARCH_PAGE_SIZE,
      offset
    );
    spotifySearchResults.value = result.tracks;
    spotifySearchOffset.value = result.offset;
    spotifySearchTotal.value = result.total;
  } catch (error: any) {
    if (error instanceof SpotifyAuthError) {
      spotifyStore.setConnected(false);
      notificationsStore.showNotification(error.message, 'error');
    }
    spotifyError.value = error?.message || 'Failed to search Spotify';
    spotifySearchResults.value = [];
    spotifySearchOffset.value = 0;
    spotifySearchTotal.value = 0;
  } finally {
    spotifySearching.value = false;
  }
}

async function goToPreviousPage() {
  if (!canPagePrevious.value || spotifySearching.value) return;
  await performSpotifySearch(Math.max(0, spotifySearchOffset.value - SPOTIFY_SEARCH_PAGE_SIZE));
}

async function goToNextPage() {
  if (!canPageNext.value || spotifySearching.value) return;
  await performSpotifySearch(spotifySearchOffset.value + SPOTIFY_SEARCH_PAGE_SIZE);
}

function selectSpotifyTrack(track: any) {
  selectedSpotifyTrack.value = track;
  fromSpotify.value = true;

  name.value = track.name;
  const totalSeconds = track.durationSeconds;
  durationMinutes.value = Math.floor(totalSeconds / 60);
  durationSeconds.value = totalSeconds % 60;
  spotifyId.value = track.id;

  if (track.images && track.images.length > 0) {
    albumArtUrl.value = track.images[0].url;
  }

  spotifySearchQuery.value = '';
  spotifySearchResults.value = [];
  spotifySearchOffset.value = 0;
  spotifySearchTotal.value = 0;
}

function clearSpotifySelection() {
  selectedSpotifyTrack.value = null;
  fromSpotify.value = false;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function resetForm() {
  name.value = '';
  durationMinutes.value = 3;
  durationSeconds.value = 30;
  spotifyId.value = '';
  albumArtUrl.value = '';
  selectedClassIds.value = [];
  selectedTagIds.value = [];
  usesWeights.value = false;
  weightCategory.value = 'normal';
  selectedSpotifyTrack.value = null;
  fromSpotify.value = false;
  spotifySearchQuery.value = '';
  spotifySearchResults.value = [];
  spotifySearchOffset.value = 0;
  spotifySearchTotal.value = 0;
}

function toggleClass(classId: number) {
  const index = selectedClassIds.value.indexOf(classId);
  if (index === -1) {
    selectedClassIds.value.push(classId);
  } else {
    selectedClassIds.value.splice(index, 1);
  }
}

function isClassSelected(classId: number): boolean {
  return selectedClassIds.value.includes(classId);
}

function toggleTag(tagId: number) {
  const index = selectedTagIds.value.indexOf(tagId);
  if (index === -1) {
    selectedTagIds.value.push(tagId);
  } else {
    selectedTagIds.value.splice(index, 1);
  }
}

function isTagSelected(tagId: number): boolean {
  return selectedTagIds.value.includes(tagId);
}

async function handleSubmit() {
  if (!name.value.trim()) {
    notificationsStore.showNotification('Please enter a song name', 'error');
    return;
  }

  if (totalDurationSeconds.value <= 0) {
    notificationsStore.showNotification('Please enter a valid duration', 'error');
    return;
  }

  if (spotifyId.value.trim()) {
    const existingSong = songsStore.songs.find((s) => s.spotifyId === spotifyId.value.trim());
    if (existingSong) {
      notificationsStore.showNotification(
        `Song "${existingSong.name}" already exists with this Spotify track`,
        'error'
      );
      return;
    }
  }

  isSubmitting.value = true;

  try {
    await songsStore.addSong({
      name: name.value.trim(),
      durationSeconds: totalDurationSeconds.value,
      spotifyId: spotifyId.value.trim() || undefined,
      albumArtUrl: albumArtUrl.value.trim() || undefined,
      classIds: [...selectedClassIds.value],
      tagIds: [...selectedTagIds.value],
      usesWeights: usesWeights.value,
      weightCategory: usesWeights.value ? weightCategory.value : undefined,
    });

    notificationsStore.showNotification('Song added successfully', 'success');
    emit('saved');
    resetForm();
  } catch (error) {
    console.error('Failed to add song:', error);
    notificationsStore.showNotification('Failed to add song', 'error');
  } finally {
    isSubmitting.value = false;
  }
}

function handleCancel() {
  resetForm();
  emit('cancel');
}
</script>

<template>
  <div class="page-shell form-page">
    <button type="button" class="btn btn-ghost back-link" @click="handleCancel">
      <AppIcon name="arrow-left" :size="16" />
      <span>Back</span>
    </button>

    <div class="form-card">
      <h1 class="form-title">Add song</h1>

      <div
        v-if="spotifyStore.isConnected && authStore.isAuthenticated && !selectedSpotifyTrack"
        class="spotify-search-section"
      >
        <div class="spotify-search-header">
          <AppIcon name="spotify" :size="16" />
          <span>Search Spotify</span>
        </div>

        <div class="search-box">
          <AppIcon name="search" :size="16" class="search-icon" />
          <input
            v-model="spotifySearchQuery"
            type="text"
            placeholder="Search tracks by name or artist..."
            class="form-input search-input"
          />
          <AppIcon v-if="spotifySearching" name="refresh" :size="15" class="search-spinner" />
        </div>

        <div v-if="spotifyError" class="spotify-error">
          {{ spotifyError }}
        </div>

        <div v-if="spotifySearchResults.length > 0" class="spotify-results">
          <button
            v-for="track in spotifySearchResults"
            :key="track.id"
            type="button"
            class="spotify-track"
            @click="selectSpotifyTrack(track)"
          >
            <img
              v-if="track.images && track.images[0]"
              :src="track.images[track.images.length - 1].url"
              :alt="track.album"
              class="track-image"
            />
            <div v-else class="track-image-placeholder">
              <AppIcon name="music" :size="16" />
            </div>

            <div class="track-details">
              <div class="track-name">{{ track.name }}</div>
              <div class="track-artist">{{ track.artists.join(', ') }}</div>
              <div class="track-album">{{ track.album }}</div>
            </div>

            <div class="track-duration mono">{{ formatDuration(track.durationSeconds) }}</div>
          </button>
        </div>

        <div
          v-if="spotifySearchResults.length > 0 && spotifySearchTotal > SPOTIFY_SEARCH_PAGE_SIZE"
          class="search-pager"
        >
          <button
            type="button"
            class="btn-icon pager-btn"
            :disabled="!canPagePrevious || spotifySearching"
            aria-label="Previous results"
            @click="goToPreviousPage"
          >
            <AppIcon name="chevron-left" :size="16" />
          </button>
          <button
            type="button"
            class="btn-icon pager-btn"
            :disabled="!canPageNext || spotifySearching"
            aria-label="Next results"
            @click="goToNextPage"
          >
            <AppIcon name="chevron-right" :size="16" />
          </button>
        </div>

        <p class="search-divider">Or enter details manually below</p>
      </div>

      <div v-if="selectedSpotifyTrack && fromSpotify" class="selected-spotify-banner">
        <img
          v-if="selectedSpotifyTrack.images && selectedSpotifyTrack.images[0]"
          :src="selectedSpotifyTrack.images[0].url"
          :alt="selectedSpotifyTrack.album"
          class="banner-image"
        />
        <div class="banner-info">
          <div class="banner-title">
            <AppIcon name="spotify" :size="13" />
            <span>Selected from Spotify</span>
          </div>
          <div class="banner-track">{{ selectedSpotifyTrack.name }}</div>
          <div class="banner-artist">{{ selectedSpotifyTrack.artists.join(', ') }}</div>
        </div>
        <button
          type="button"
          class="btn btn-secondary btn-small"
          @click="clearSpotifySelection"
        >
          Edit manually
        </button>
      </div>

      <form @submit.prevent="handleSubmit">
        <div class="form-field">
          <label class="form-label" for="song-name">Song name *</label>
          <input
            id="song-name"
            v-model="name"
            type="text"
            class="form-input"
            placeholder="Uptown Funk"
            required
            :disabled="isSubmitting"
            :readonly="fromSpotify"
            :class="{ 'from-spotify': fromSpotify }"
          />
        </div>

        <div class="form-field">
          <label class="form-label">Duration *</label>
          <div class="duration-inputs">
            <div class="duration-field">
              <input
                v-model.number="durationMinutes"
                type="number"
                class="form-input mono"
                min="0"
                max="59"
                :disabled="isSubmitting"
                :readonly="fromSpotify"
                :class="{ 'from-spotify': fromSpotify }"
              />
              <span>min</span>
            </div>
            <div class="duration-field">
              <input
                v-model.number="durationSeconds"
                type="number"
                class="form-input mono"
                min="0"
                max="59"
                :disabled="isSubmitting"
                :readonly="fromSpotify"
                :class="{ 'from-spotify': fromSpotify }"
              />
              <span>sec</span>
            </div>
          </div>
        </div>

        <input v-if="spotifyId" v-model="spotifyId" type="hidden" />

        <div class="form-field">
          <label class="form-label">Weights</label>
          <label class="checkbox-row" for="uses-weights">
            <input
              id="uses-weights"
              v-model="usesWeights"
              type="checkbox"
              :disabled="isSubmitting"
            />
            <span>This song uses weights</span>
          </label>
        </div>

        <div v-if="usesWeights" class="form-field">
          <label class="form-label">Weight category</label>
          <div class="radio-group">
            <label class="radio-option" for="weight-light">
              <input
                id="weight-light"
                v-model="weightCategory"
                type="radio"
                value="light"
                :disabled="isSubmitting"
              />
              <span>Light</span>
            </label>
            <label class="radio-option" for="weight-normal">
              <input
                id="weight-normal"
                v-model="weightCategory"
                type="radio"
                value="normal"
                :disabled="isSubmitting"
              />
              <span>Normal</span>
            </label>
            <label class="radio-option" for="weight-heavy">
              <input
                id="weight-heavy"
                v-model="weightCategory"
                type="radio"
                value="heavy"
                :disabled="isSubmitting"
              />
              <span>Heavy</span>
            </label>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label">Exercise classes</label>
          <div v-if="classesStore.classes.length > 0" class="chip-grid">
            <button
              v-for="exerciseClass in classesStore.classes"
              :key="exerciseClass.id"
              type="button"
              class="chip"
              :class="{ selected: isClassSelected(exerciseClass.id!) }"
              :disabled="isSubmitting"
              @click="toggleClass(exerciseClass.id!)"
            >
              {{ exerciseClass.name }}
            </button>
          </div>
          <small v-else class="hint">
            No exercise classes available yet. Add them in the Classes tab.
          </small>
        </div>

        <div class="form-field">
          <label class="form-label">Tags</label>
          <div v-if="tagsStore.tags.length > 0" class="chip-grid">
            <button
              v-for="tag in tagsStore.tags"
              :key="tag.id"
              type="button"
              class="chip tag-chip"
              :class="{ selected: isTagSelected(tag.id!) }"
              :style="
                tag.color && isTagSelected(tag.id!)
                  ? {
                      backgroundColor: tag.color,
                      borderColor: tag.color,
                      color: '#fff',
                    }
                  : {}
              "
              :disabled="isSubmitting"
              @click="toggleTag(tag.id!)"
            >
              <span
                v-if="tag.color && !isTagSelected(tag.id!)"
                class="chip-dot"
                :style="{ backgroundColor: tag.color }"
              ></span>
              <span>{{ tag.name }}</span>
            </button>
          </div>
          <small v-else class="hint">
            No tags available yet. Create tags in the Tags tab.
          </small>
        </div>

        <div class="form-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isSubmitting"
            @click="handleCancel"
          >
            Cancel
          </button>
          <button type="submit" class="btn btn-primary" :disabled="isSubmitting">
            {{ isSubmitting ? 'Adding...' : 'Add song' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.form-page {
  max-width: 680px;
}

.back-link {
  padding-left: 0.4rem;
  margin-bottom: 0.75rem;
}

.form-card {
  padding: 1.5rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.form-title {
  font-size: 1.375rem;
  font-weight: 700;
  margin-bottom: 1.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.hint {
  display: block;
  margin-top: 0.25rem;
  color: var(--color-text-light);
  font-size: 0.8125rem;
}

.duration-inputs {
  display: flex;
  gap: 1rem;
}

.duration-field {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.duration-field input {
  width: 78px;
  text-align: center;
}

.duration-field span {
  font-size: 0.875rem;
  color: var(--color-text-light);
}

.checkbox-row,
.radio-option {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9375rem;
  color: var(--color-text);
  cursor: pointer;
}

.checkbox-row input,
.radio-option input {
  width: 16px;
  height: 16px;
  accent-color: var(--color-primary);
}

.radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
}

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.42rem 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.chip:hover:not(:disabled):not(.selected) {
  background-color: var(--color-background-subtle);
  border-color: var(--color-border-strong);
}

.chip.selected {
  background-color: var(--color-primary-solid);
  border-color: var(--color-primary-solid);
  color: #ffffff;
}

.chip:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.chip-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

/* Spotify search */
.spotify-search-section {
  padding-bottom: 1.25rem;
  margin-bottom: 1.25rem;
  border-bottom: 1px solid var(--color-border);
}

.spotify-search-header {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-spotify);
  margin-bottom: 0.65rem;
}

.search-box {
  position: relative;
}

.search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  pointer-events: none;
}

.search-input {
  padding-left: 2.3rem;
  padding-right: 2.3rem;
}

.search-spinner {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: translateY(-50%) rotate(0deg);
  }
  to {
    transform: translateY(-50%) rotate(360deg);
  }
}

.spotify-error {
  margin-top: 0.65rem;
  padding: 0.65rem 0.8rem;
  background-color: var(--color-error-soft);
  border: 1px solid var(--color-error-border);
  border-radius: var(--radius-sm);
  color: var(--color-error);
  font-size: 0.875rem;
}

.spotify-results {
  margin-top: 0.65rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.spotify-track {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.6rem 0.75rem;
  border: none;
  border-bottom: 1px solid var(--color-border);
  background-color: var(--color-surface);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.spotify-track:last-child {
  border-bottom: none;
}

.spotify-track:hover {
  background-color: var(--color-background-subtle);
}

.track-image {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-xs);
  object-fit: cover;
  flex-shrink: 0;
}

.track-image-placeholder {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-xs);
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-background-mute);
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.track-details {
  flex: 1;
  min-width: 0;
}

.track-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-heading);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-artist {
  font-size: 0.8125rem;
  color: var(--color-text-light);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-album {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-duration {
  font-size: 0.8125rem;
  color: var(--color-text-light);
  flex-shrink: 0;
}

.search-pager {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
  margin-top: 0.45rem;
}

.pager-btn {
  border: 1px solid var(--color-border);
}

.search-divider {
  margin: 0.85rem 0 0;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

/* Selected Spotify banner (flat surface tint, no gradient) */
.selected-spotify-banner {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.85rem;
  margin-bottom: 1.25rem;
  background-color: var(--color-spotify-soft);
  border: 1px solid var(--color-spotify-border);
  border-radius: var(--radius-sm);
}

.banner-image {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-xs);
  object-fit: cover;
  flex-shrink: 0;
}

.banner-info {
  flex: 1;
  min-width: 0;
}

.banner-title {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.75rem;
  color: var(--color-spotify);
  font-weight: 600;
  margin-bottom: 0.15rem;
}

.banner-track {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-heading);
}

.banner-artist {
  font-size: 0.8125rem;
  color: var(--color-text-light);
}

input.from-spotify {
  background-color: var(--color-spotify-soft);
  border-color: var(--color-spotify-border);
}

@media (max-width: 640px) {
  .selected-spotify-banner {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

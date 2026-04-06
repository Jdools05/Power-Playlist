<!--
  SongForm.vue
  
  Form component for adding songs to the library.
  Supports selecting exercise classes and optional Spotify ID.
-->
<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useSongsStore, useClassesStore, useTagsStore, useAuthStore, useNotificationsStore } from '../stores';
import type { WeightCategory, SpotifyTrack } from '@power-playlist/shared';
import * as spotifyApi from '../services/spotifyApiClient';

// Events emitted to parent
const emit = defineEmits<{
  (e: 'saved'): void;
  (e: 'cancel'): void;
}>();

const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const authStore = useAuthStore();
const notificationsStore = useNotificationsStore();

// Spotify state
const isSpotifyConnected = ref(false);
const useSpotifyMode = ref(false);
const spotifySearchQuery = ref('');
const spotifySearchResults = ref<any[]>([]);
const spotifySearching = ref(false);
const spotifyError = ref('');
const searchDebounceTimeout = ref<ReturnType<typeof setTimeout> | null>(null);
const selectedSpotifyTrack = ref<any | null>(null);

// Form state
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

// Computed total duration in seconds
const totalDurationSeconds = computed(() => {
  return (durationMinutes.value * 60) + durationSeconds.value;
});

// Check Spotify connection on mount
onMounted(async () => {
  if (authStore.isAuthenticated) {
    try {
      isSpotifyConnected.value = await spotifyApi.isSpotifyConnected();
    } catch (error) {
      console.error('Failed to check Spotify connection:', error);
    }
  }
});

// Watch search query for debounced search
watch(spotifySearchQuery, () => {
  if (searchDebounceTimeout.value) {
    clearTimeout(searchDebounceTimeout.value);
  }

  searchDebounceTimeout.value = setTimeout(async () => {
    if (spotifySearchQuery.value.trim() && useSpotifyMode.value) {
      await performSpotifySearch();
    } else {
      spotifySearchResults.value = [];
    }
  }, 300);
});

/**
 * Perform Spotify search
 */
async function performSpotifySearch() {
  spotifySearching.value = true;
  spotifyError.value = '';

  try {
    const result = await spotifyApi.searchTracks(spotifySearchQuery.value, 5);
    spotifySearchResults.value = result.tracks;
  } catch (error: any) {
    spotifyError.value = error.message || 'Failed to search Spotify';
    spotifySearchResults.value = [];
  } finally {
    spotifySearching.value = false;
  }
}

/**
 * Select a Spotify track and auto-fill form
 */
function selectSpotifyTrack(track: any) {
  selectedSpotifyTrack.value = track;
  fromSpotify.value = true;

  // Auto-fill form fields
  name.value = track.name;
  const totalSeconds = track.durationSeconds;
  durationMinutes.value = Math.floor(totalSeconds / 60);
  durationSeconds.value = totalSeconds % 60;
  spotifyId.value = track.id;
  
  // Get album art URL (use largest image)
  if (track.images && track.images.length > 0) {
    albumArtUrl.value = track.images[0].url;
  }

  // Clear search
  spotifySearchQuery.value = '';
  spotifySearchResults.value = [];
}

/**
 * Clear Spotify selection and switch to manual mode
 */
function clearSpotifySelection() {
  selectedSpotifyTrack.value = null;
  fromSpotify.value = false;
  useSpotifyMode.value = false;
}

/**
 * Toggle between Spotify and Manual mode
 */
function toggleMode() {
  useSpotifyMode.value = !useSpotifyMode.value;
  if (useSpotifyMode.value) {
    spotifySearchQuery.value = '';
    spotifySearchResults.value = [];
    selectedSpotifyTrack.value = null;
  }
}

/**
 * Format duration for display
 */
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Reset form to initial state.
 */
/**
 * Reset form to initial state.
 */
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
}

/**
 * Toggle class selection.
 */
function toggleClass(classId: number) {
  const index = selectedClassIds.value.indexOf(classId);
  if (index === -1) {
    selectedClassIds.value.push(classId);
  } else {
    selectedClassIds.value.splice(index, 1);
  }
}

/**
 * Check if a class is selected.
 */
function isClassSelected(classId: number): boolean {
  return selectedClassIds.value.includes(classId);
}

/**
 * Toggle tag selection.
 */
function toggleTag(tagId: number) {
  const index = selectedTagIds.value.indexOf(tagId);
  if (index === -1) {
    selectedTagIds.value.push(tagId);
  } else {
    selectedTagIds.value.splice(index, 1);
  }
}

/**
 * Check if a tag is selected.
 */
function isTagSelected(tagId: number): boolean {
  return selectedTagIds.value.includes(tagId);
}

/**
 * Handle form submission.
 */
async function handleSubmit() {
  // Validate required fields
  if (!name.value.trim()) {
    notificationsStore.showNotification('Please enter a song name', 'error');
    return;
  }

  if (totalDurationSeconds.value <= 0) {
    notificationsStore.showNotification('Please enter a valid duration', 'error');
    return;
  }

  // Check for duplicate Spotify ID
  if (spotifyId.value.trim()) {
    const existingSong = songsStore.songs.find(s => s.spotifyId === spotifyId.value.trim());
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

    notificationsStore.showNotification('Song added successfully!', 'success');
    emit('saved');
    resetForm();
  } catch (error) {
    console.error('Failed to add song:', error);
    notificationsStore.showNotification('Failed to add song', 'error');
  } finally {
    isSubmitting.value = false;
  }
}

/**
 * Handle cancel action.
 */
function handleCancel() {
  resetForm();
  emit('cancel');
}
</script>

<template>
  <div class="song-form">
    <h2>Add Song</h2>
    
    <!-- Spotify/Manual Mode Toggle (only if Spotify connected) -->
    <div v-if="isSpotifyConnected && authStore.isAuthenticated" class="mode-toggle">
      <button
        type="button"
        @click="toggleMode"
        :class="['btn-mode', { active: useSpotifyMode }]"
        :disabled="fromSpotify"
      >
        🎧 Spotify Search
      </button>
      <button
        type="button"
        @click="toggleMode"
        :class="['btn-mode', { active: !useSpotifyMode }]"
        :disabled="fromSpotify"
      >
        ✏️ Manual Entry
      </button>
    </div>

    <!-- Spotify Search Section -->
    <div v-if="useSpotifyMode && isSpotifyConnected" class="spotify-search-section">
      <div class="search-box">
        <input
          v-model="spotifySearchQuery"
          type="text"
          placeholder="Search Spotify tracks..."
          class="spotify-search-input"
        />
        <span v-if="spotifySearching" class="search-loading">🔍</span>
      </div>

      <div v-if="spotifyError" class="spotify-error">
        {{ spotifyError }}
      </div>

      <div v-if="spotifySearchResults.length > 0" class="spotify-results">
        <div
          v-for="track in spotifySearchResults"
          :key="track.id"
          @click="selectSpotifyTrack(track)"
          class="spotify-track"
        >
          <img
            v-if="track.images && track.images[0]"
            :src="track.images[track.images.length - 1].url"
            :alt="track.album"
            class="track-image"
          />
          <div v-else class="track-image-placeholder">🎵</div>
          
          <div class="track-details">
            <div class="track-name">{{ track.name }}</div>
            <div class="track-artist">{{ track.artists.join(', ') }}</div>
            <div class="track-album">{{ track.album }}</div>
          </div>
          
          <div class="track-duration">{{ formatDuration(track.durationSeconds) }}</div>
        </div>
      </div>
    </div>

    <!-- Selected Spotify Track Banner -->
    <div v-if="selectedSpotifyTrack && fromSpotify" class="selected-spotify-banner">
      <img
        v-if="selectedSpotifyTrack.images && selectedSpotifyTrack.images[0]"
        :src="selectedSpotifyTrack.images[0].url"
        :alt="selectedSpotifyTrack.album"
        class="banner-image"
      />
      <div class="banner-info">
        <div class="banner-title">✓ Selected from Spotify</div>
        <div class="banner-track">{{ selectedSpotifyTrack.name }}</div>
        <div class="banner-artist">{{ selectedSpotifyTrack.artists.join(', ') }}</div>
      </div>
      <button type="button" @click="clearSpotifySelection" class="btn-clear-spotify">
        ✕ Clear & Edit Manually
      </button>
    </div>
    
    <form @submit.prevent="handleSubmit">
      <!-- Song Name -->
      <div class="form-group">
        <label for="song-name">Song Name *</label>
        <input
          id="song-name"
          v-model="name"
          type="text"
          placeholder="e.g., Uptown Funk"
          required
          :disabled="isSubmitting"
          :readonly="fromSpotify"
          :class="{ 'from-spotify': fromSpotify }"
        />
      </div>
      
      <!-- Duration -->
      <div class="form-group">
        <label>Duration *</label>
        <div class="duration-inputs">
          <div class="duration-field">
            <input
              v-model.number="durationMinutes"
              type="number"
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
      
      <!-- Spotify ID (hidden, auto-filled) -->
      <input v-if="spotifyId" type="hidden" v-model="spotifyId" />

      <!-- Weights -->
      <div class="form-group">
        <label>Weights</label>
        <div class="checkbox-group">
          <input
            id="uses-weights"
            v-model="usesWeights"
            type="checkbox"
            :disabled="isSubmitting"
          />
          <label for="uses-weights">This song uses weights</label>
        </div>
      </div>

      <!-- Weight Category -->
      <div v-if="usesWeights" class="form-group">
        <label>Weight Category</label>
        <div class="radio-group">
          <div class="radio-option">
            <input
              id="weight-light"
              v-model="weightCategory"
              type="radio"
              value="light"
              :disabled="isSubmitting"
            />
            <label for="weight-light">Light</label>
          </div>
          <div class="radio-option">
            <input
              id="weight-normal"
              v-model="weightCategory"
              type="radio"
              value="normal"
              :disabled="isSubmitting"
            />
            <label for="weight-normal">Normal</label>
          </div>
          <div class="radio-option">
            <input
              id="weight-heavy"
              v-model="weightCategory"
              type="radio"
              value="heavy"
              :disabled="isSubmitting"
            />
            <label for="weight-heavy">Heavy</label>
          </div>
        </div>
      </div>
      
      <!-- Exercise Classes -->
      <div class="form-group">
        <label>Exercise Classes</label>
        <div class="class-chips">
          <button
            v-for="exerciseClass in classesStore.classes"
            :key="exerciseClass.id"
            type="button"
            class="chip"
            :class="{ selected: isClassSelected(exerciseClass.id!) }"
            @click="toggleClass(exerciseClass.id!)"
            :disabled="isSubmitting"
          >
            {{ exerciseClass.name }}
          </button>
        </div>
        <small v-if="classesStore.classes.length === 0" class="hint">
          No exercise classes available. Add some in settings.
        </small>
      </div>
      
      <!-- Tags -->
      <div class="form-group">
        <label>Tags</label>
        <div class="class-chips">
          <button
            v-for="tag in tagsStore.tags"
            :key="tag.id"
            type="button"
            class="chip tag-chip"
            :class="{ selected: isTagSelected(tag.id!) }"
            :style="tag.color && isTagSelected(tag.id!) ? { 
              background: tag.color, 
              borderColor: tag.color,
              color: '#fff'
            } : {}"
            @click="toggleTag(tag.id!)"
            :disabled="isSubmitting"
          >
            {{ tag.name }}
          </button>
        </div>
        <small v-if="tagsStore.tags.length === 0" class="hint">
          No tags available. Create tags in the tag management screen.
        </small>
      </div>
      
      <!-- Form Actions -->
      <div class="form-actions">
        <button
          type="button"
          class="btn btn-secondary"
          @click="handleCancel"
          :disabled="isSubmitting"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Adding...' : 'Add Song' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.song-form {
  padding: 1rem;
  background-color: var(--color-background-soft);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid var(--color-border);
}

h2 {
  margin: 0 0 1.5rem;
  color: var(--color-heading);
}

.form-group {
  margin-bottom: 1rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: var(--color-text);
}

input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  font-size: 1rem;
  background-color: var(--color-background);
  color: var(--color-text);
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
}

input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

input:disabled {
  background-color: var(--color-background-mute);
  cursor: not-allowed;
}

.hint {
  display: block;
  margin-top: 0.25rem;
  color: var(--color-text-light);
  font-size: 0.85rem;
}

/* Duration inputs */
.duration-inputs {
  display: flex;
  gap: 1rem;
}
</style>


.duration-field {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.duration-field input {
  width: 80px;
  text-align: center;
}

.duration-field span {
  color: var(--color-text-light);
}

/* Checkbox & Radio */
.checkbox-group, .radio-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.checkbox-group input, .radio-group input {
  width: auto;
  accent-color: var(--color-primary);
}

.checkbox-group label, .radio-option label {
  margin: 0;
  font-weight: 400;
  color: var(--color-text);
}

.radio-group {
  display: flex;
  gap: 1.5rem;
  margin-top: 0.5rem;
}

/* Class selection chips */
.class-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  padding: 0.5rem 1rem;
  background-color: var(--color-secondary);
  border: 2px solid transparent;
  border-radius: 20px;
  font-size: 0.9rem;
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
}

.chip:hover:not(:disabled) {
  background-color: var(--color-secondary-hover);
}

.chip.selected {
  background-color: var(--color-primary);
  color: var(--color-text-inverted);
  border-color: var(--color-primary-hover);
}

.chip:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Form actions */
.form-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
  margin-top: 1.5rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background-color: var(--color-primary);
  color: var(--color-text-inverted);
}

.btn-primary:hover:not(:disabled) {
  background-color: var(--color-primary-hover);
}

.btn-secondary {
  background-color: var(--color-secondary);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background-color: var(--color-secondary-hover);
}

/* Spotify Mode Toggle */
.mode-toggle {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
  padding: 0.5rem;
  background-color: var(--color-background-soft);
  border-radius: 8px;
}

.btn-mode {
  flex: 1;
  padding: 0.75rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-background);
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.95rem;
}

.btn-mode.active {
  background-color: var(--color-primary);
  color: var(--color-text-inverted);
  border-color: var(--color-primary);
}

.btn-mode:hover:not(:disabled):not(.active) {
  background-color: var(--color-background-mute);
  border-color: var(--color-border-hover);
}

.btn-mode:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Spotify Search Section */
.spotify-search-section {
  margin-bottom: 1.5rem;
  padding: 1rem;
  border: 2px dashed var(--color-border);
  border-radius: 8px;
  background-color: var(--color-background-soft);
}

.search-box {
  position: relative;
  margin-bottom: 1rem;
}

.spotify-search-input {
  width: 100%;
  padding: 0.75rem 2.5rem 0.75rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  font-size: 1rem;
  background-color: var(--color-background);
  color: var(--color-text);
}

.search-loading {
  position: absolute;
  right: 1rem;
  top: 50%;
  transform: translateY(-50%);
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: translateY(-50%) rotate(0deg); }
  to { transform: translateY(-50%) rotate(360deg); }
}

.spotify-error {
  padding: 0.75rem;
  background-color: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 6px;
  color: #ef4444;
  font-size: 0.9rem;
}

.spotify-results {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 300px;
  overflow-y: auto;
}

.spotify-track {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-background);
  cursor: pointer;
  transition: all 0.2s;
}

.spotify-track:hover {
  background-color: var(--color-background-mute);
  border-color: var(--color-primary);
  transform: translateX(4px);
}

.track-image {
  width: 50px;
  height: 50px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
}

.track-image-placeholder {
  width: 50px;
  height: 50px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-background-mute);
  font-size: 1.5rem;
  flex-shrink: 0;
}

.track-details {
  flex: 1;
  min-width: 0;
}

.track-name {
  font-weight: 600;
  color: var(--color-heading);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-artist {
  font-size: 0.9rem;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-album {
  font-size: 0.85rem;
  color: var(--color-text-light);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-duration {
  font-size: 0.9rem;
  color: var(--color-text-light);
  flex-shrink: 0;
}

/* Selected Spotify Banner */
.selected-spotify-banner {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  margin-bottom: 1.5rem;
  background: linear-gradient(135deg, rgba(30, 215, 96, 0.1) 0%, rgba(30, 215, 96, 0.05) 100%);
  border: 2px solid rgba(30, 215, 96, 0.3);
  border-radius: 8px;
}

.banner-image {
  width: 80px;
  height: 80px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}

.banner-info {
  flex: 1;
}

.banner-title {
  font-size: 0.85rem;
  color: #1ed760;
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.banner-track {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-heading);
  margin-bottom: 0.25rem;
}

.banner-artist {
  font-size: 0.9rem;
  color: var(--color-text);
}

.btn-clear-spotify {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-background);
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.9rem;
  white-space: nowrap;
}

.btn-clear-spotify:hover {
  background-color: var(--color-background-mute);
  border-color: var(--color-border-hover);
}

/* Form fields from Spotify */
input.from-spotify {
  background-color: rgba(30, 215, 96, 0.05);
  border-color: rgba(30, 215, 96, 0.3);
}

input.from-spotify:focus {
  border-color: rgba(30, 215, 96, 0.5);
  box-shadow: 0 0 0 3px rgba(30, 215, 96, 0.1);
}

@media (max-width: 640px) {
  .selected-spotify-banner {
    flex-direction: column;
    align-items: flex-start;
  }

  .btn-clear-spotify {
    width: 100%;
  }

  .mode-toggle {
    flex-direction: column;
  }
}
</style>

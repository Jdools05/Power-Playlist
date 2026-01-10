<!--
  SongEdit.vue
  
  Form component for editing existing songs in the library.
  Supports updating name, duration, classes, tags, and Spotify ID.
-->
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useSongsStore, useClassesStore, useTagsStore } from '../stores';
import type { Song, WeightCategory } from '@power-playlist/shared';

const props = defineProps<{
  song: Song;
}>();

const emit = defineEmits<{
  (e: 'saved'): void;
  (e: 'cancel'): void;
}>();

const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();

// Form state
const name = ref('');
const durationMinutes = ref(3);
const durationSeconds = ref(30);
const spotifyId = ref('');
const selectedClassIds = ref<number[]>([]);
const selectedTagIds = ref<number[]>([]);
const usesWeights = ref(false);
const weightCategory = ref<WeightCategory>('normal');
const isSubmitting = ref(false);

// Computed total duration in seconds
const totalDurationSeconds = computed(() => {
  return (durationMinutes.value * 60) + durationSeconds.value;
});

/**
 * Initialize form with song data.
 */
onMounted(() => {
  name.value = props.song.name;
  durationMinutes.value = Math.floor(props.song.durationSeconds / 60);
  durationSeconds.value = props.song.durationSeconds % 60;
  spotifyId.value = props.song.spotifyId || '';
  selectedClassIds.value = [...props.song.classIds];
  selectedTagIds.value = props.song.tagIds ? [...props.song.tagIds] : [];
  usesWeights.value = props.song.usesWeights || false;
  weightCategory.value = props.song.weightCategory || 'normal';
});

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
  if (!props.song.id) return;

  // Validate required fields
  if (!name.value.trim()) {
    alert('Please enter a song name');
    return;
  }

  if (totalDurationSeconds.value <= 0) {
    alert('Please enter a valid duration');
    return;
  }

  isSubmitting.value = true;

  try {
    await songsStore.updateSong(props.song.id, {
      name: name.value.trim(),
      durationSeconds: totalDurationSeconds.value,
      spotifyId: spotifyId.value.trim() || undefined,
      classIds: [...selectedClassIds.value],
      tagIds: [...selectedTagIds.value],
      usesWeights: usesWeights.value,
      weightCategory: usesWeights.value ? weightCategory.value : undefined,
    });

    emit('saved');
  } catch (error) {
    console.error('Failed to update song:', error);
  } finally {
    isSubmitting.value = false;
  }
}

/**
 * Handle cancel action.
 */
function handleCancel() {
  emit('cancel');
}
</script>

<template>
  <div class="song-edit">
    <h2>Edit Song</h2>
    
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
            />
            <span>sec</span>
          </div>
        </div>
      </div>
      
      <!-- Spotify ID (optional) -->
      <div class="form-group">
        <label for="spotify-id">Spotify Track ID</label>
        <input
          id="spotify-id"
          v-model="spotifyId"
          type="text"
          placeholder="Optional - for future Spotify integration"
          :disabled="isSubmitting"
        />
        <small class="hint">
          You can find this in a Spotify track URL after "track/"
        </small>
      </div>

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
          {{ isSubmitting ? 'Saving...' : 'Save Changes' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.song-edit {
  padding: 1rem;
  background: var(--color-bg);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

h2 {
  margin: 0 0 1.5rem;
  color: var(--color-text);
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
  background: var(--color-bg);
  color: var(--color-text);
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
}

input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.2);
}

input:disabled {
  background: var(--color-secondary);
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

/* Class and tag selection chips */
.class-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  padding: 0.5rem 1rem;
  background: var(--color-secondary);
  border: 2px solid transparent;
  border-radius: 20px;
  font-size: 0.9rem;
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
}

.chip:hover:not(:disabled) {
  background: var(--color-secondary-hover);
}

.chip.selected {
  background: var(--color-primary);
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
  background: var(--color-primary);
  color: var(--color-text-inverted);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-text);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-secondary-hover);
}
</style>

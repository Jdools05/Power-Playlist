<!--
  SongEdit.vue

  Form for editing existing songs in the library.
-->
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useSongsStore, useClassesStore, useTagsStore } from '../stores';
import type { Song, WeightCategory } from '@power-playlist/shared';
import AppIcon from './AppIcon.vue';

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

const name = ref('');
const durationMinutes = ref(3);
const durationSeconds = ref(30);
const spotifyId = ref('');
const selectedClassIds = ref<number[]>([]);
const selectedTagIds = ref<number[]>([]);
const usesWeights = ref(false);
const weightCategory = ref<WeightCategory>('normal');
const isSubmitting = ref(false);

const totalDurationSeconds = computed(() => {
  return durationMinutes.value * 60 + durationSeconds.value;
});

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
  if (!props.song.id) return;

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

function handleCancel() {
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
      <h1 class="form-title">Edit song</h1>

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
              />
              <span>sec</span>
            </div>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="spotify-id">Spotify track ID</label>
          <input
            id="spotify-id"
            v-model="spotifyId"
            type="text"
            class="form-input mono"
            placeholder="Optional track ID"
            :disabled="isSubmitting"
          />
          <small class="hint">Found in a Spotify track URL after "track/"</small>
        </div>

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
            {{ isSubmitting ? 'Saving...' : 'Save changes' }}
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
  margin-top: 0.3rem;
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
</style>

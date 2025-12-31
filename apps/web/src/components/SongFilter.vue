<!--
  SongFilter.vue

  A reusable component for filtering a list of songs based on various criteria.
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useTagsStore, useClassesStore } from '../stores';
import type { Song, Tag, ExerciseClass } from 'shared';
import Modal from './Modal.vue';

const props = defineProps<{
  songs: Song[];
}>();

const emit = defineEmits<{
  (e: 'update:filteredSongs', songs: Song[]): void;
}>();

const tagsStore = useTagsStore();
const classesStore = useClassesStore();

// Filter state
const searchQuery = ref('');
const selectedTags = ref<number[]>([]);
const selectedClasses = ref<number[]>([]);
const selectedWeight = ref<string>('any');
const minMinutes = ref<number | null>(null);
const minSeconds = ref<number | null>(null);
const maxMinutes = ref<number | null>(null);
const maxSeconds = ref<number | null>(null);
const showAdvanced = ref(false);

// Modal state
const showTagsModal = ref(false);
const showClassesModal = ref(false);
const tempSelectedTags = ref<number[]>([]);
const tempSelectedClasses = ref<number[]>([]);

const weightCategories = [
  { value: 'any', label: 'No Filtering' },
  { value: 'any_weights', label: 'Any Weights' },
  { value: 'none', label: 'No Weights' },
  { value: 'light', label: 'Light' },
  { value: 'normal', label: 'Normal' },
  { value: 'heavy', label: 'Heavy' },
];

const minDuration = computed(() => {
  const mins = minMinutes.value || 0;
  const secs = minSeconds.value || 0;
  return mins * 60 + secs;
});

const maxDuration = computed(() => {
  const mins = maxMinutes.value || 0;
  const secs = maxSeconds.value || 0;
  if (mins === 0 && secs === 0) return null;
  return mins * 60 + secs;
});

const filteredSongs = computed(() => {
  let songsToFilter = [...props.songs];

  if (searchQuery.value) {
    songsToFilter = songsToFilter.filter(song =>
      song.name.toLowerCase().includes(searchQuery.value.toLowerCase())
    );
  }

  // Advanced filters
  if (showAdvanced.value) {
    if (selectedTags.value.length > 0) {
      songsToFilter = songsToFilter.filter(song =>
        selectedTags.value.every(tagId => song.tagIds.includes(tagId))
      );
    }

    if (selectedClasses.value.length > 0) {
      songsToFilter = songsToFilter.filter(song =>
        selectedClasses.value.every(classId => song.classIds.includes(classId))
      );
    }

    if (selectedWeight.value !== 'any') {
      if (selectedWeight.value === 'none') {
        songsToFilter = songsToFilter.filter(song => !song.usesWeights);
      } else if (selectedWeight.value === 'any_weights') {
        songsToFilter = songsToFilter.filter(song => song.usesWeights);
      } else {
        songsToFilter = songsToFilter.filter(
          song => song.weightCategory === selectedWeight.value
        );
      }
    }

    if (minDuration.value > 0) {
      songsToFilter = songsToFilter.filter(song => song.durationSeconds >= minDuration.value);
    }

    if (maxDuration.value) {
      songsToFilter = songsToFilter.filter(song => song.durationSeconds <= maxDuration.value);
    }
  }

  return songsToFilter;
});


watch(
  filteredSongs,
  newFilteredSongs => {
    emit('update:filteredSongs', newFilteredSongs);
  },
  { immediate: true }
);

function openTagsModal() {
  tempSelectedTags.value = [...selectedTags.value];
  showTagsModal.value = true;
}

function openClassesModal() {
  tempSelectedClasses.value = [...selectedClasses.value];
  showClassesModal.value = true;
}

function applyTags() {
  selectedTags.value = [...tempSelectedTags.value];
  showTagsModal.value = false;
}

function applyClasses() {
  selectedClasses.value = [...tempSelectedClasses.value];
  showClassesModal.value = false;
}

const advancedFilterCount = computed(() => {
  let count = 0;
  if (selectedWeight.value !== 'any') count++;
  if (selectedTags.value.length > 0) count++;
  if (selectedClasses.value.length > 0) count++;
  if (minDuration.value > 0) count++;
  if (maxDuration.value) count++;
  return count;
});

function resetFilters() {
  searchQuery.value = '';
  resetAdvancedFilters();
}

function resetAdvancedFilters() {
  selectedTags.value = [];
  selectedClasses.value = [];
  selectedWeight.value = 'any';
  minMinutes.value = null;
  minSeconds.value = null;
  maxMinutes.value = null;
  maxSeconds.value = null;
}
</script>

<template>
  <div class="filter-container">
    <div class="main-filter">
      <div class="filter-group">
        <input
          type="text"
          v-model="searchQuery"
          placeholder="Search by title..."
          class="form-input"
        />
      </div>
    </div>

    <div @click="showAdvanced = !showAdvanced" class="advanced-toggle">
      <h3>
        Advanced
        <span v-if="advancedFilterCount > 0"> ({{ advancedFilterCount }})</span>
      </h3>
      <span class="advanced-arrow" :class="{ 'rotated': showAdvanced }">▼</span>
    </div>

    <div v-if="showAdvanced" class="advanced-filters">
      <div class="song-filter">
        <div class="filter-group full-width">
          <div class="duration-row">
            <div class="filter-group duration-container">
              <label>Min Duration</label>
              <div class="duration-group">
                <input type="number" v-model.number="minMinutes" placeholder="minutes" class="form-input" min="0" />
                <input type="number" v-model.number="minSeconds" placeholder="seconds" class="form-input" min="0" max="59" />
              </div>
            </div>
            <div class="filter-group duration-container">
              <label>Max Duration</label>
              <div class="duration-group">
                <input type="number" v-model.number="maxMinutes" placeholder="minutes" class="form-input" min="0" />
                <input type="number" v-model.number="maxSeconds" placeholder="seconds" class="form-input" min="0" max="59" />
              </div>
            </div>
          </div>
        </div>
        <div class="filter-group">
          <label>Weights</label>
          <select v-model="selectedWeight" class="form-select">
            <option v-for="cat in weightCategories" :key="cat.value" :value="cat.value">
              {{ cat.label }}
            </option>
          </select>
        </div>
        <div class="filter-group">
          <label>Tags</label>
          <button @click="openTagsModal" class="btn filter-btn">
            Select Tags {{ selectedTags.length > 0 ? `(${selectedTags.length})` : '' }}
          </button>
        </div>
        <div class="filter-group">
          <label>Classes</label>
          <button @click="openClassesModal" class="btn filter-btn">
            Select Classes {{ selectedClasses.length > 0 ? `(${selectedClasses.length})` : '' }}
          </button>
        </div>
      </div>
      <div class="filter-footer">
        <button v-if="advancedFilterCount > 0" @click="resetAdvancedFilters" class="btn-link">
          Reset Advanced Filters
        </button>
      </div>
    </div>


    <!-- Tags Modal -->
    <Modal :show="showTagsModal" @close="showTagsModal = false">
      <h3 class="modal-header">Filter by Tags</h3>
      <div class="checklist">
        <label v-for="tag in tagsStore.tags" :key="tag.id" class="checklist-item">
          <input type="checkbox" :value="tag.id" v-model="tempSelectedTags" />
          <span class="tag-pill" :style="{ backgroundColor: tag.color }">{{ tag.name }}</span>
        </label>
      </div>
      <div class="modal-actions">
        <button @click="showTagsModal = false" class="btn btn-secondary">Cancel</button>
        <button @click="applyTags" class="btn btn-primary">Apply</button>
      </div>
    </Modal>

    <!-- Classes Modal -->
    <Modal :show="showClassesModal" @close="showClassesModal = false">
      <h3 class="modal-header">Filter by Classes</h3>
      <div class="checklist">
        <label v-for="cls in classesStore.classes" :key="cls.id" class="checklist-item">
          <input type="checkbox" :value="cls.id" v-model="tempSelectedClasses" />
          <span>{{ cls.name }}</span>
        </label>
      </div>
      <div class="modal-actions">
        <button @click="showClassesModal = false" class="btn btn-secondary">Cancel</button>
        <button @click="applyClasses" class="btn btn-primary">Apply</button>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.filter-container {
  background: var(--color-background-soft);
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.main-filter {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.main-filter .filter-group {
  flex: 1;
  min-width: 0;
}

.advanced-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  margin-top: 1rem;
}

.advanced-toggle h3 {
  color: var(--color-heading);
  margin: 0;
  font-size: 1.1rem;
}

.advanced-arrow {
  transition: transform 0.2s;
  display: inline-block;
  color: var(--color-heading);
}

.advanced-arrow.rotated {
  transform: rotate(180deg);
}

.advanced-filters {
  margin-top: 1rem;
  border-top: 1px solid var(--color-border);
  padding-top: 1rem;
}

.song-filter {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: flex-end;
}

.filter-group {
  flex: 1;
  min-width: 150px;
}

.filter-group.full-width {
  flex-basis: 100%;
}

.duration-row {
  display: flex;
  gap: 1rem;
  width: 100%;
}

.filter-group label {
  display: block;
  font-size: 0.8rem;
  font-weight: 500;
  margin-bottom: 0.25rem;
  color: var(--color-text-light);
}

.duration-container {
  min-width: 120px;
}

.duration-group {
  display: flex;
  gap: 0.5rem;
}
.duration-group input {
  width: 50%;
}

.form-input,
.form-select,
.filter-btn {
  width: 100%;
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-background);
  color: var(--color-text);
  font-size: 0.9rem;
  text-align: left;
  box-sizing: border-box; /* Added for consistent sizing */
}

.filter-btn {
  cursor: pointer;
}

.filter-btn:hover {
  background-color: var(--color-background-mute);
}

.filter-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 1rem;
  margin-top: 1rem;
  min-height: 24px;
}

.btn-link {
  background: none;
  border: none;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.85rem;
}
.btn-link:hover {
  text-decoration: underline;
}

/* Modal styles */
.modal-header {
  margin-top: 0;
  margin-bottom: 1.5rem;
}
.checklist {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  max-height: 50vh;
  overflow-y: auto;
  padding: 0.5rem;
  background-color: var(--color-background-soft);
  border-radius: 6px;
}
.checklist-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}
.checklist-item:hover {
  background-color: var(--color-background-mute);
}
.checklist-item input {
  width: 16px;
  height: 16px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
.tag-pill {
  padding: 0.25rem 0.6rem;
  border-radius: 12px;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--color-text-inverted);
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
</style>

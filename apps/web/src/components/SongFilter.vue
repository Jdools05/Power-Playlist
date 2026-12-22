<!--
  SongFilter.vue

  Reusable search and filter bar for song lists.
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useTagsStore, useClassesStore } from '../stores';
import type { Song } from 'shared';
import Modal from './Modal.vue';
import AppIcon from './AppIcon.vue';

const props = defineProps<{
  songs: Song[];
}>();

const emit = defineEmits<{
  (e: 'update:filteredSongs', songs: Song[]): void;
}>();

const tagsStore = useTagsStore();
const classesStore = useClassesStore();

const searchQuery = ref('');
const selectedTags = ref<number[]>([]);
const selectedClasses = ref<number[]>([]);
const selectedWeight = ref<string>('any');
const minMinutes = ref<number | null>(null);
const minSeconds = ref<number | null>(null);
const maxMinutes = ref<number | null>(null);
const maxSeconds = ref<number | null>(null);
const showAdvanced = ref(false);

const showTagsModal = ref(false);
const showClassesModal = ref(false);
const tempSelectedTags = ref<number[]>([]);
const tempSelectedClasses = ref<number[]>([]);

const weightCategories = [
  { value: 'any', label: 'Any' },
  { value: 'any_weights', label: 'Uses weights' },
  { value: 'none', label: 'No weights' },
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
    const query = searchQuery.value.toLowerCase();
    songsToFilter = songsToFilter.filter((song) =>
      song.name.toLowerCase().includes(query)
    );
  }

  if (showAdvanced.value) {
    if (selectedTags.value.length > 0) {
      songsToFilter = songsToFilter.filter((song) =>
        selectedTags.value.every((tagId) => song.tagIds.includes(tagId))
      );
    }

    if (selectedClasses.value.length > 0) {
      songsToFilter = songsToFilter.filter((song) =>
        selectedClasses.value.every((classId) => song.classIds.includes(classId))
      );
    }

    if (selectedWeight.value !== 'any') {
      if (selectedWeight.value === 'none') {
        songsToFilter = songsToFilter.filter((song) => !song.usesWeights);
      } else if (selectedWeight.value === 'any_weights') {
        songsToFilter = songsToFilter.filter((song) => song.usesWeights);
      } else {
        songsToFilter = songsToFilter.filter(
          (song) => song.weightCategory === selectedWeight.value
        );
      }
    }

    if (minDuration.value > 0) {
      songsToFilter = songsToFilter.filter(
        (song) => song.durationSeconds >= minDuration.value
      );
    }

    if (maxDuration.value !== null) {
      songsToFilter = songsToFilter.filter(
        (song) => song.durationSeconds <= maxDuration.value!
      );
    }
  }

  return songsToFilter;
});

watch(
  filteredSongs,
  (newFilteredSongs) => {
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
  <div class="filter-bar">
    <div class="search-row">
      <div class="search-input-wrap">
        <AppIcon name="search" :size="16" class="search-icon" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Filter by song title..."
          class="form-input search-input"
          aria-label="Filter by song title"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="btn-icon clear-search"
          aria-label="Clear search"
          @click="searchQuery = ''"
        >
          <AppIcon name="x" :size="14" />
        </button>
      </div>

      <button
        type="button"
        class="btn btn-secondary filter-toggle"
        :class="{ active: showAdvanced || advancedFilterCount > 0 }"
        :aria-expanded="showAdvanced"
        @click="showAdvanced = !showAdvanced"
      >
        <span>Filters</span>
        <span v-if="advancedFilterCount > 0" class="filter-count tabular">
          {{ advancedFilterCount }}
        </span>
        <AppIcon
          name="chevron-down"
          :size="15"
          class="toggle-arrow"
          :class="{ rotated: showAdvanced }"
        />
      </button>
    </div>

    <div v-if="showAdvanced" class="advanced-panel">
      <div class="filter-grid">
        <div class="filter-group">
          <label class="filter-label">Min duration</label>
          <div class="duration-pair">
            <input
              v-model.number="minMinutes"
              type="number"
              min="0"
              placeholder="min"
              class="form-input mono"
            />
            <input
              v-model.number="minSeconds"
              type="number"
              min="0"
              max="59"
              placeholder="sec"
              class="form-input mono"
            />
          </div>
        </div>

        <div class="filter-group">
          <label class="filter-label">Max duration</label>
          <div class="duration-pair">
            <input
              v-model.number="maxMinutes"
              type="number"
              min="0"
              placeholder="min"
              class="form-input mono"
            />
            <input
              v-model.number="maxSeconds"
              type="number"
              min="0"
              max="59"
              placeholder="sec"
              class="form-input mono"
            />
          </div>
        </div>

        <div class="filter-group">
          <label class="filter-label" for="weight-filter">Weights</label>
          <select id="weight-filter" v-model="selectedWeight" class="form-select">
            <option v-for="cat in weightCategories" :key="cat.value" :value="cat.value">
              {{ cat.label }}
            </option>
          </select>
        </div>

        <div class="filter-group">
          <label class="filter-label">Tags</label>
          <button type="button" class="form-input filter-select-btn" @click="openTagsModal">
            <span>
              {{ selectedTags.length > 0 ? `${selectedTags.length} selected` : 'Any tag' }}
            </span>
          </button>
        </div>

        <div class="filter-group">
          <label class="filter-label">Classes</label>
          <button type="button" class="form-input filter-select-btn" @click="openClassesModal">
            <span>
              {{ selectedClasses.length > 0 ? `${selectedClasses.length} selected` : 'Any class' }}
            </span>
          </button>
        </div>
      </div>

      <div v-if="advancedFilterCount > 0" class="filter-footer">
        <button type="button" class="btn btn-ghost btn-small" @click="resetAdvancedFilters">
          Reset filters
        </button>
      </div>
    </div>

    <Modal :show="showTagsModal" @close="showTagsModal = false">
      <h3 class="modal-header">Filter by tags</h3>
      <div v-if="tagsStore.tags.length === 0" class="modal-empty">
        No tags created yet.
      </div>
      <div v-else class="checklist">
        <label v-for="tag in tagsStore.tags" :key="tag.id" class="checklist-item">
          <input v-model="tempSelectedTags" type="checkbox" :value="tag.id" />
          <span class="tag-pill" :style="{ backgroundColor: tag.color }">{{ tag.name }}</span>
        </label>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="showTagsModal = false">
          Cancel
        </button>
        <button type="button" class="btn btn-primary" @click="applyTags">Apply</button>
      </div>
    </Modal>

    <Modal :show="showClassesModal" @close="showClassesModal = false">
      <h3 class="modal-header">Filter by classes</h3>
      <div v-if="classesStore.classes.length === 0" class="modal-empty">
        No exercise classes created yet.
      </div>
      <div v-else class="checklist">
        <label v-for="cls in classesStore.classes" :key="cls.id" class="checklist-item">
          <input v-model="tempSelectedClasses" type="checkbox" :value="cls.id" />
          <span>{{ cls.name }}</span>
        </label>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="showClassesModal = false">
          Cancel
        </button>
        <button type="button" class="btn btn-primary" @click="applyClasses">Apply</button>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.filter-bar {
  margin-bottom: 1rem;
}

.search-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.search-input-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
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
  padding-right: 2.2rem;
}

.clear-search {
  position: absolute;
  right: 0.35rem;
  top: 50%;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
}

.filter-toggle.active {
  border-color: var(--color-primary-border);
  color: var(--color-primary);
  background-color: var(--color-primary-soft);
}

.filter-count {
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

.toggle-arrow {
  transition: transform 0.15s ease;
}

.toggle-arrow.rotated {
  transform: rotate(180deg);
}

.advanced-panel {
  margin-top: 0.75rem;
  padding: 1rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 0.85rem;
}

.filter-group {
  min-width: 0;
}

.filter-label {
  display: block;
  margin-bottom: 0.35rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-light);
}

.duration-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
}

.filter-select-btn {
  text-align: left;
  cursor: pointer;
}

.filter-select-btn:hover {
  background-color: var(--color-background-subtle);
}

.filter-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--color-border);
}

.modal-header {
  margin: 0 0 1rem;
  font-size: 1.1rem;
  padding-right: 2rem;
}

.modal-empty {
  padding: 1rem 0;
  color: var(--color-text-light);
  font-size: 0.875rem;
}

.checklist {
  display: flex;
  flex-direction: column;
  max-height: 50vh;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  margin-bottom: 1rem;
}

.checklist-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.checklist-item:last-child {
  border-bottom: none;
}

.checklist-item:hover {
  background-color: var(--color-background-subtle);
}

.checklist-item input {
  width: 16px;
  height: 16px;
  accent-color: var(--color-primary);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>

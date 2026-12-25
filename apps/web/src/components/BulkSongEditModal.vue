<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useClassesStore, useTagsStore } from '../stores';
import Modal from './Modal.vue';
import type { BulkSongEditInput, BulkSongWeightValue } from '../stores/songsStore';

const props = withDefaults(
  defineProps<{
    show: boolean;
    selectedCount: number;
    isSubmitting?: boolean;
  }>(),
  {
    isSubmitting: false,
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'apply', payload: BulkSongEditInput): void;
}>();

const classesStore = useClassesStore();
const tagsStore = useTagsStore();

const updateMode = ref<'add' | 'set'>('add');
const updateClasses = ref(true);
const updateTags = ref(true);
const updateWeights = ref(false);

const selectedClassIds = ref<number[]>([]);
const selectedTagIds = ref<number[]>([]);
const selectedWeight = ref<BulkSongWeightValue>('normal');

const canSubmit = computed(
  () =>
    !props.isSubmitting &&
    props.selectedCount > 0 &&
    (updateClasses.value || updateTags.value || updateWeights.value)
);

watch(
  () => props.show,
  (show) => {
    if (!show) {
      updateMode.value = 'add';
      updateClasses.value = true;
      updateTags.value = true;
      updateWeights.value = false;
      selectedClassIds.value = [];
      selectedTagIds.value = [];
      selectedWeight.value = 'normal';
    }
  }
);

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

function closeModal() {
  if (props.isSubmitting) return;
  emit('close');
}

function applyChanges() {
  if (!canSubmit.value) return;

  const payload: BulkSongEditInput = {
    updateMode: updateMode.value,
  };

  if (updateClasses.value) {
    payload.classIds = [...selectedClassIds.value];
  }

  if (updateTags.value) {
    payload.tagIds = [...selectedTagIds.value];
  }

  if (updateWeights.value) {
    payload.weight = selectedWeight.value;
  }

  emit('apply', payload);
}
</script>

<template>
  <Modal :show="show" @close="closeModal">
    <div class="bulk-edit-modal">
      <h3>Bulk edit songs</h3>
      <p class="selected-count tabular">
        Editing <strong>{{ selectedCount }}</strong> {{ selectedCount === 1 ? 'song' : 'songs' }}
      </p>

      <div class="form-field">
        <label class="form-label">Class and tag update mode</label>
        <div class="mode-options">
          <label class="mode-option">
            <input v-model="updateMode" type="radio" value="add" :disabled="isSubmitting" />
            <span>Add to existing values</span>
          </label>
          <label class="mode-option">
            <input v-model="updateMode" type="radio" value="set" :disabled="isSubmitting" />
            <span>Replace existing values</span>
          </label>
        </div>
      </div>

      <div class="form-field">
        <label class="section-toggle">
          <input v-model="updateClasses" type="checkbox" :disabled="isSubmitting" />
          <span>Update classes</span>
        </label>
        <div v-if="updateClasses" class="chip-list">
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
      </div>

      <div class="form-field">
        <label class="section-toggle">
          <input v-model="updateTags" type="checkbox" :disabled="isSubmitting" />
          <span>Update tags</span>
        </label>
        <div v-if="updateTags" class="chip-list">
          <button
            v-for="tag in tagsStore.tags"
            :key="tag.id"
            type="button"
            class="chip"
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
      </div>

      <div class="form-field">
        <label class="section-toggle">
          <input v-model="updateWeights" type="checkbox" :disabled="isSubmitting" />
          <span>Set weight category</span>
        </label>
        <div v-if="updateWeights" class="mode-options">
          <label class="mode-option">
            <input v-model="selectedWeight" type="radio" value="none" :disabled="isSubmitting" />
            <span>No weights</span>
          </label>
          <label class="mode-option">
            <input v-model="selectedWeight" type="radio" value="light" :disabled="isSubmitting" />
            <span>Light</span>
          </label>
          <label class="mode-option">
            <input v-model="selectedWeight" type="radio" value="normal" :disabled="isSubmitting" />
            <span>Normal</span>
          </label>
          <label class="mode-option">
            <input v-model="selectedWeight" type="radio" value="heavy" :disabled="isSubmitting" />
            <span>Heavy</span>
          </label>
        </div>
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isSubmitting"
          @click="closeModal"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="!canSubmit"
          @click="applyChanges"
        >
          {{
            isSubmitting
              ? 'Applying...'
              : `Apply to ${selectedCount} ${selectedCount === 1 ? 'song' : 'songs'}`
          }}
        </button>
      </div>
    </div>
  </Modal>
</template>

<style scoped>
.bulk-edit-modal h3 {
  margin: 0 0 0.25rem;
  font-size: 1.15rem;
  padding-right: 2rem;
}

.selected-count {
  margin: 0 0 1.25rem;
  font-size: 0.875rem;
  color: var(--color-text-light);
}

.section-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-heading);
  cursor: pointer;
}

.section-toggle input,
.mode-option input {
  width: 15px;
  height: 15px;
  accent-color: var(--color-primary);
}

.mode-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1.1rem;
  margin-top: 0.5rem;
}

.mode-option {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.875rem;
  color: var(--color-text);
  cursor: pointer;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.6rem;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.chip:hover:not(:disabled):not(.selected) {
  background-color: var(--color-background-subtle);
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

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}
</style>

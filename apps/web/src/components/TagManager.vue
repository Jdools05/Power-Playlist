<!--
  TagManager.vue

  Create, edit, and delete color-coded tags for organizing songs.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { useTagsStore } from '../stores';
import type { Tag } from '../types';
import AppIcon from './AppIcon.vue';

const tagsStore = useTagsStore();

const colorOptions: string[] = [
  '#d9482b',
  '#b91c1c',
  '#b45309',
  '#15803d',
  '#0f766e',
  '#1d4ed8',
  '#4f46e5',
  '#475569',
];

const showForm = ref(false);
const editingTag = ref<Tag | null>(null);
const tagName = ref('');
const tagColor = ref(colorOptions[0]);
const isSubmitting = ref(false);

function showAddForm() {
  editingTag.value = null;
  tagName.value = '';
  tagColor.value = colorOptions[0];
  showForm.value = true;
}

function showEditForm(tag: Tag) {
  editingTag.value = tag;
  tagName.value = tag.name;
  tagColor.value = tag.color || colorOptions[0];
  showForm.value = true;
}

function cancelForm() {
  showForm.value = false;
  editingTag.value = null;
  tagName.value = '';
  tagColor.value = colorOptions[0];
}

async function handleSubmit() {
  if (!tagName.value.trim()) {
    alert('Please enter a tag name');
    return;
  }

  isSubmitting.value = true;

  try {
    if (editingTag.value?.id) {
      await tagsStore.updateTag(editingTag.value.id, {
        name: tagName.value.trim(),
        color: tagColor.value,
      });
    } else {
      await tagsStore.addTag({
        name: tagName.value.trim(),
        color: tagColor.value,
      });
    }
    cancelForm();
  } catch (error) {
    console.error('Failed to save tag:', error);
  } finally {
    isSubmitting.value = false;
  }
}

async function handleDelete(tag: Tag) {
  if (!tag.id) return;

  const confirmed = confirm(
    `Delete tag "${tag.name}"?\n\nThis will remove it from all songs that use it.`
  );

  if (confirmed) {
    await tagsStore.deleteTag(tag.id);
  }
}
</script>

<template>
  <div class="page-shell tag-manager">
    <div class="page-header">
      <div>
        <h1 class="page-title">Tags</h1>
        <p class="page-subtitle tabular">
          {{ tagsStore.tags.length }} {{ tagsStore.tags.length === 1 ? 'tag' : 'tags' }}
        </p>
      </div>
      <button v-if="!showForm" type="button" class="btn btn-primary" @click="showAddForm">
        <AppIcon name="plus" :size="16" />
        <span>New tag</span>
      </button>
    </div>

    <div v-if="!showForm">
      <div v-if="tagsStore.tags.length === 0" class="state-message">
        <p>No tags created yet. Tags help you label sections like warmup, arms, or cooldown.</p>
      </div>

      <div v-else class="item-list" role="list">
        <div
          v-for="tag in tagsStore.tags"
          :key="tag.id"
          class="item-row"
          role="listitem"
        >
          <div class="tag-display">
            <span
              class="tag-color"
              :style="{ backgroundColor: tag.color || '#787166' }"
            ></span>
            <span class="tag-name">{{ tag.name }}</span>
          </div>
          <div class="item-actions">
            <button
              type="button"
              class="btn-icon"
              title="Edit tag"
              aria-label="Edit tag"
              @click="showEditForm(tag)"
            >
              <AppIcon name="edit" :size="16" />
            </button>
            <button
              type="button"
              class="btn-icon btn-danger"
              title="Delete tag"
              aria-label="Delete tag"
              @click="handleDelete(tag)"
            >
              <AppIcon name="trash" :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="form-card">
      <h2 class="form-title">{{ editingTag ? 'Edit tag' : 'New tag' }}</h2>

      <form @submit.prevent="handleSubmit">
        <div class="form-field">
          <label class="form-label" for="tag-name">Tag name *</label>
          <input
            id="tag-name"
            v-model="tagName"
            type="text"
            class="form-input"
            placeholder="High energy, Warmup, Cooldown"
            required
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-field">
          <label class="form-label">Color</label>
          <div class="color-picker">
            <button
              v-for="color in colorOptions"
              :key="color"
              type="button"
              class="color-option"
              :class="{ selected: tagColor === color }"
              :style="{ backgroundColor: color }"
              :aria-label="`Select color ${color}`"
              :disabled="isSubmitting"
              @click="tagColor = color"
            >
              <AppIcon v-if="tagColor === color" name="check" :size="16" />
            </button>
          </div>
        </div>

        <div class="form-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isSubmitting"
            @click="cancelForm"
          >
            Cancel
          </button>
          <button type="submit" class="btn btn-primary" :disabled="isSubmitting">
            {{ isSubmitting ? 'Saving...' : editingTag ? 'Save changes' : 'Create tag' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.tag-manager {
  max-width: 720px;
}

.item-list {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.item-row:last-child {
  border-bottom: none;
}

.tag-display {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.tag-color {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tag-name {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-heading);
}

.item-actions {
  display: flex;
  gap: 0.15rem;
}

.form-card {
  padding: 1.5rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.form-title {
  font-size: 1.25rem;
  font-weight: 700;
  margin-bottom: 1.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.color-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.color-option {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-sm);
  border: 2px solid transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  transition: box-shadow 0.15s ease, opacity 0.15s ease;
}

.color-option:hover:not(:disabled) {
  opacity: 0.9;
}

.color-option.selected {
  box-shadow: 0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-heading);
}

.color-option:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

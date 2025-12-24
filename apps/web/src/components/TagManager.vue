<!--
  TagManager.vue
  
  Component for creating, editing, and deleting tags.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { useTagsStore } from '../stores';
import type { Tag } from '../types';

const tagsStore = useTagsStore();

const colorOptions: string[] = [
  '#3498db', // blue
  '#e74c3c', // red
  '#2ecc71', // green
  '#f39c12', // orange
  '#9b59b6', // purple
  '#1abc9c', // teal
  '#e91e63', // pink
  '#34495e', // dark gray
];

// Form state
const showForm = ref(false);
const editingTag = ref<Tag | null>(null);
const tagName = ref('');
const tagColor = ref(colorOptions[0]);
const isSubmitting = ref(false);

/**
 * Show the form for adding a new tag.
 */
function showAddForm() {
  editingTag.value = null;
  tagName.value = '';
  tagColor.value = colorOptions[0];
  showForm.value = true;
}

/**
 * Show the form for editing an existing tag.
 */
function showEditForm(tag: Tag) {
  editingTag.value = tag;
  tagName.value = tag.name;
  tagColor.value = tag.color || colorOptions[0];
  showForm.value = true;
}

/**
 * Cancel form and reset state.
 */
function cancelForm() {
  showForm.value = false;
  editingTag.value = null;
  tagName.value = '';
  tagColor.value = colorOptions[0];
}

/**
 * Handle form submission.
 */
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

/**
 * Delete a tag.
 */
async function handleDelete(tag: Tag) {
  if (!tag.id) return;

  const confirmed = confirm(
    `Are you sure you want to delete the tag "${tag.name}"?\n\n` +
    'This will remove it from all songs that use it.'
  );

  if (confirmed) {
    await tagsStore.deleteTag(tag.id);
  }
}
</script>

<template>
  <div class="tag-manager">
    <div class="header">
      <h2>Manage Tags</h2>
    </div>

    <!-- Tag List -->
    <div v-if="!showForm">
      <div class="action-bar">
        <button class="btn btn-primary" @click="showAddForm">
          + New Tag
        </button>
      </div>

      <div v-if="tagsStore.tags.length === 0" class="empty-state">
        <p>No tags created yet.</p>
        <p class="hint">Tags help you categorize and organize your songs.</p>
      </div>

      <div v-else class="tag-list">
        <div
          v-for="tag in tagsStore.tags"
          :key="tag.id"
          class="tag-item"
        >
          <div class="tag-display">
            <span
              class="tag-color"
              :style="{ background: tag.color || '#ccc' }"
            ></span>
            <span class="tag-name">{{ tag.name }}</span>
          </div>
          <div class="tag-actions">
            <button
              class="btn-icon"
              title="Edit tag"
              @click="showEditForm(tag)"
            >
              ✏️
            </button>
            <button
              class="btn-icon btn-danger"
              title="Delete tag"
              @click="handleDelete(tag)"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Tag Form -->
    <div v-else class="tag-form">
      <h3>{{ editingTag ? 'Edit Tag' : 'New Tag' }}</h3>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="tag-name">Tag Name *</label>
          <input
            id="tag-name"
            v-model="tagName"
            type="text"
            placeholder="e.g., High Energy, Warm-up"
            required
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-group">
          <label>Color</label>
          <div class="color-picker">
            <button
              v-for="color in colorOptions"
              :key="color"
              type="button"
              class="color-option"
              :class="{ selected: tagColor === color }"
              :style="{ background: color }"
              @click="tagColor = color"
              :disabled="isSubmitting"
            >
              <span v-if="tagColor === color">✓</span>
            </button>
          </div>
        </div>

        <div class="form-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="cancelForm"
            :disabled="isSubmitting"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="isSubmitting"
          >
            {{ isSubmitting ? 'Saving...' : (editingTag ? 'Save Changes' : 'Create Tag') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.tag-manager {
  padding: 1rem;
}

.header {
  margin-bottom: 1.5rem;
}

.header h2 {
  margin: 0;
  color: #2c3e50;
}

.action-bar {
  margin-bottom: 1rem;
}

.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.empty-state p {
  margin: 0.5rem 0;
}

.hint {
  font-size: 0.9rem;
  color: #888;
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.tag-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  transition: box-shadow 0.2s;
}

.tag-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.tag-display {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.tag-color {
  display: block;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px #ddd;
}

.tag-name {
  font-weight: 500;
  color: #2c3e50;
}

.tag-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-icon {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.btn-icon:hover {
  background: #f0f0f0;
}

.btn-icon.btn-danger:hover {
  background: #fee;
}

/* Tag Form */
.tag-form {
  background: #fff;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.tag-form h3 {
  margin: 0 0 1.5rem;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 1.5rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #555;
}

input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  background: #fff;
  color: #2c3e50;
  transition: border-color 0.2s, box-shadow 0.2s;
}

input:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.2);
}

input:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
}

.color-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.color-option {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  border: 3px solid transparent;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.2rem;
  font-weight: bold;
}

.color-option:hover:not(:disabled) {
  transform: scale(1.1);
}

.color-option.selected {
  border-color: #2c3e50;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #2c3e50;
}

.color-option:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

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
  background: #3498db;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #2980b9;
}

.btn-secondary {
  background: #e9ecef;
  color: #495057;
}

.btn-secondary:hover:not(:disabled) {
  background: #dee2e6;
}
</style>

<!--
  ExerciseClassManager.vue
  
  Component for creating, editing, and deleting exercise classes.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { useClassesStore } from '../stores';
import type { ExerciseClass } from '../types';
import { LIMITS } from '../constants';

const classesStore = useClassesStore();

// Form state
const showForm = ref(false);
const editingClass = ref<ExerciseClass | null>(null);
const className = ref('');
const classDescription = ref('');
const isSubmitting = ref(false);

/**
 * Show the form for adding a new class.
 */
function showAddForm() {
  editingClass.value = null;
  className.value = '';
  classDescription.value = '';
  showForm.value = true;
}

/**
 * Show the form for editing an existing class.
 */
function showEditForm(exerciseClass: ExerciseClass) {
  editingClass.value = exerciseClass;
  className.value = exerciseClass.name;
  classDescription.value = exerciseClass.description || '';
  showForm.value = true;
}

/**
 * Cancel form and reset state.
 */
function cancelForm() {
  showForm.value = false;
  editingClass.value = null;
  className.value = '';
  classDescription.value = '';
}

/**
 * Handle form submission.
 */
async function handleSubmit() {
  if (!className.value.trim()) {
    alert('Please enter a class name');
    return;
  }

  isSubmitting.value = true;

  try {
    if (editingClass.value?.id) {
      await classesStore.updateClass(editingClass.value.id, {
        name: className.value.trim(),
        description: classDescription.value.trim() || undefined,
      });
    } else {
      await classesStore.addClass({
        name: className.value.trim(),
        description: classDescription.value.trim() || undefined,
      });
    }
    cancelForm();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save class';
    alert(message);
  } finally {
    isSubmitting.value = false;
  }
}

/**
 * Delete a class.
 */
async function handleDelete(exerciseClass: ExerciseClass) {
  if (!exerciseClass.id) return;

  const confirmed = confirm(
    `Are you sure you want to delete the class "${exerciseClass.name}"?\n\n` +
    'This will remove it from all songs that use it.'
  );

  if (confirmed) {
    try {
      await classesStore.deleteClass(exerciseClass.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete class';
      alert(message);
    }
  }
}
</script>

<template>
  <div class="class-manager">
    <div class="header">
      <h2>Manage Exercise Classes</h2>
      <p class="limit-info">{{ classesStore.classes.length }} / {{ LIMITS.MAX_EXERCISE_CLASSES }} classes</p>
    </div>

    <!-- Class List -->
    <div v-if="!showForm">
      <div class="action-bar">
        <button 
          class="btn btn-primary" 
          @click="showAddForm"
          :disabled="classesStore.classes.length >= LIMITS.MAX_EXERCISE_CLASSES"
        >
          + New Exercise Class
        </button>
      </div>

      <div v-if="classesStore.classes.length === 0" class="empty-state">
        <p>No exercise classes created yet.</p>
        <p class="hint">Exercise classes help you categorize songs by workout type.</p>
      </div>

      <div v-else class="class-list">
        <div
          v-for="exerciseClass in classesStore.classes"
          :key="exerciseClass.id"
          class="class-item"
        >
          <div class="class-display">
            <div>
              <div class="class-name">{{ exerciseClass.name }}</div>
              <div v-if="exerciseClass.description" class="class-description">
                {{ exerciseClass.description }}
              </div>
            </div>
          </div>
          <div class="class-actions">
            <button
              class="btn-icon"
              title="Edit class"
              @click="showEditForm(exerciseClass)"
            >
              ✏️
            </button>
            <button
              class="btn-icon btn-danger"
              title="Delete class"
              @click="handleDelete(exerciseClass)"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Class Form -->
    <div v-else class="class-form">
      <h3>{{ editingClass ? 'Edit Exercise Class' : 'New Exercise Class' }}</h3>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="class-name">Class Name *</label>
          <input
            id="class-name"
            v-model="className"
            type="text"
            placeholder="e.g., Zumba, HIIT, Yoga"
            required
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-group">
          <label for="class-description">Description</label>
          <textarea
            id="class-description"
            v-model="classDescription"
            placeholder="Optional description of this class type"
            rows="3"
            :disabled="isSubmitting"
          />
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
            {{ isSubmitting ? 'Saving...' : (editingClass ? 'Save Changes' : 'Create Class') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.class-manager {
  padding: 0 1rem;
  max-width: 800px;
  margin: 0 auto;
}

.header {
  margin-bottom: 1.5rem;
}

.header h2 {
  margin: 0 0 0.5rem;
  color: var(--color-heading);
}

.limit-info {
  margin: 0;
  font-size: 0.9rem;
  color: var(--color-text-light);
}

.action-bar {
  margin-bottom: 1rem;
}

.empty-state {
  text-align: center;
  padding: 3rem;
  color: var(--color-text-light);
}

.empty-state p {
  margin: 0.5rem 0;
}

.hint {
  font-size: 0.9rem;
  color: var(--color-text-light);
}

.class-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.class-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  transition: box-shadow 0.2s;
}

.class-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.class-display {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
  min-width: 0;
}

.class-name {
  font-weight: 500;
  color: var(--color-heading);
  font-size: 1rem;
}

.class-description {
  font-size: 0.85rem;
  color: var(--color-text-light);
  margin-top: 0.25rem;
}

.class-actions {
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
  color: var(--color-text); /* Ensure icon color adapts */
}

.btn-icon:hover {
  background: var(--color-background-mute);
}

.btn-icon.btn-danger:hover {
  background: var(--color-primary-soft);
}

/* Class Form */
.class-form {
  background: var(--color-background-soft);
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.class-form h3 {
  margin: 0 0 1.5rem;
  color: var(--color-heading);
}

.form-group {
  margin-bottom: 1.5rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: var(--color-text);
}

input,
textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  font-size: 1rem;
  font-family: inherit;
  background: var(--color-background);
  color: var(--color-text);
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

input:disabled,
textarea:disabled {
  background: var(--color-background-mute);
  cursor: not-allowed;
}

textarea {
  resize: vertical;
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

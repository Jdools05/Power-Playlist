<!--
  ExerciseClassManager.vue

  Create, edit, and delete exercise classes for categorizing songs.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { useClassesStore } from '../stores';
import type { ExerciseClass } from '../types';
import { LIMITS } from '../constants';
import AppIcon from './AppIcon.vue';

const classesStore = useClassesStore();

const showForm = ref(false);
const editingClass = ref<ExerciseClass | null>(null);
const className = ref('');
const classDescription = ref('');
const isSubmitting = ref(false);

function showAddForm() {
  editingClass.value = null;
  className.value = '';
  classDescription.value = '';
  showForm.value = true;
}

function showEditForm(exerciseClass: ExerciseClass) {
  editingClass.value = exerciseClass;
  className.value = exerciseClass.name;
  classDescription.value = exerciseClass.description || '';
  showForm.value = true;
}

function cancelForm() {
  showForm.value = false;
  editingClass.value = null;
  className.value = '';
  classDescription.value = '';
}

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

async function handleDelete(exerciseClass: ExerciseClass) {
  if (!exerciseClass.id) return;

  const confirmed = confirm(
    `Delete class "${exerciseClass.name}"?\n\nThis will remove it from all songs that use it.`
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
  <div class="page-shell class-manager">
    <div class="page-header">
      <div>
        <h1 class="page-title">Exercise classes</h1>
        <p class="page-subtitle mono">
          {{ classesStore.classes.length }} / {{ LIMITS.MAX_EXERCISE_CLASSES }} classes
        </p>
      </div>
      <button
        v-if="!showForm"
        type="button"
        class="btn btn-primary"
        :disabled="classesStore.classes.length >= LIMITS.MAX_EXERCISE_CLASSES"
        @click="showAddForm"
      >
        <AppIcon name="plus" :size="16" />
        <span>New class</span>
      </button>
    </div>

    <div v-if="!showForm">
      <div v-if="classesStore.classes.length === 0" class="state-message">
        <p>No exercise classes created yet. Classes group songs by workout format.</p>
      </div>

      <div v-else class="item-list" role="list">
        <div
          v-for="exerciseClass in classesStore.classes"
          :key="exerciseClass.id"
          class="item-row"
          role="listitem"
        >
          <div class="class-display">
            <div class="class-name">{{ exerciseClass.name }}</div>
            <div v-if="exerciseClass.description" class="class-description">
              {{ exerciseClass.description }}
            </div>
          </div>
          <div class="item-actions">
            <button
              type="button"
              class="btn-icon"
              title="Edit class"
              aria-label="Edit class"
              @click="showEditForm(exerciseClass)"
            >
              <AppIcon name="edit" :size="16" />
            </button>
            <button
              type="button"
              class="btn-icon btn-danger"
              title="Delete class"
              aria-label="Delete class"
              @click="handleDelete(exerciseClass)"
            >
              <AppIcon name="trash" :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="form-card">
      <h2 class="form-title">{{ editingClass ? 'Edit class' : 'New exercise class' }}</h2>

      <form @submit.prevent="handleSubmit">
        <div class="form-field">
          <label class="form-label" for="class-name">Class name *</label>
          <input
            id="class-name"
            v-model="className"
            type="text"
            class="form-input"
            placeholder="Zumba, HIIT, Yoga"
            required
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-field">
          <label class="form-label" for="class-description">Description</label>
          <textarea
            id="class-description"
            v-model="classDescription"
            class="form-textarea"
            placeholder="Optional description of this workout format"
            rows="3"
            :disabled="isSubmitting"
          />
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
            {{ isSubmitting ? 'Saving...' : editingClass ? 'Save changes' : 'Create class' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.class-manager {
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
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.item-row:last-child {
  border-bottom: none;
}

.class-display {
  flex: 1;
  min-width: 0;
}

.class-name {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-heading);
}

.class-description {
  margin-top: 0.15rem;
  font-size: 0.8125rem;
  color: var(--color-text-light);
}

.item-actions {
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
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

.form-textarea {
  resize: vertical;
  min-height: 80px;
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

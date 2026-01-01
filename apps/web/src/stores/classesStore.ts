/**
 * Pinia store for managing exercise classes.
 * 
 * This store handles CRUD operations for exercise classes and syncs
 * with the Dexie.js database for offline persistence.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { ExerciseClass, CreateExerciseClassInput } from '../types';
import { LIMITS, LIMIT_MESSAGES } from '../constants';

export const useClassesStore = defineStore('classes', () => {
  // Reactive state: array of all exercise classes
  const classes = ref<ExerciseClass[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  /**
   * Load all exercise classes from the database into the store.
   * Called on app initialization and after mutations.
   */
  async function loadClasses(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      classes.value = await db.exerciseClasses.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load classes';
      console.error('Failed to load classes:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Add a new exercise class to the database and store.
   */
  async function addClass(input: CreateExerciseClassInput): Promise<number | undefined> {
    error.value = null;
    
    // Check limit
    if (classes.value.length >= LIMITS.MAX_EXERCISE_CLASSES) {
      error.value = LIMIT_MESSAGES.EXERCISE_CLASSES;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      const id = await db.exerciseClasses.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadClasses(); // Refresh store from DB
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add class';
      }
      console.error('Failed to add class:', e);
      throw e;
    }
  }

  /**
   * Update an existing exercise class.
   */
  async function updateClass(id: number, updates: Partial<CreateExerciseClassInput>): Promise<void> {
    error.value = null;
    try {
      await db.exerciseClasses.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadClasses();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update class';
      console.error('Failed to update class:', e);
    }
  }

  /**
   * Delete an exercise class by ID.
   * Note: This does not remove class associations from songs.
   */
  async function deleteClass(id: number): Promise<void> {
    error.value = null;
    try {
      await db.exerciseClasses.delete(id);
      await loadClasses();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete class';
      console.error('Failed to delete class:', e);
    }
  }

  /**
   * Get a single class by ID.
   */
  function getClassById(id: number): ExerciseClass | undefined {
    return classes.value.find(c => c.id === id);
  }

  async function clear() {
    await db.exerciseClasses.clear();
    classes.value = [];
  }

  async function bulkAdd(data: ExerciseClass[]) {
    await db.exerciseClasses.clear();
    if (data.length > 0) {
      await db.exerciseClasses.bulkPut(data);
    }
    await loadClasses();
  }

  return {
    // State
    classes,
    isLoading,
    error,
    // Actions
    loadClasses,
    addClass,
    updateClass,
    deleteClass,
    getClassById,
    clear,
    bulkAdd,
  };
});

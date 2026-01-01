/**
 * Pinia store for managing tags.
 * 
 * This store handles CRUD operations for tags which can be
 * applied to songs for categorization.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { db } from '../db';
import type { Tag, CreateTagInput } from '../types';
import { LIMITS, LIMIT_MESSAGES } from '../constants';

export const useTagsStore = defineStore('tags', () => {
  const tags = ref<Tag[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  /**
   * Load all tags from the database.
   */
  async function loadTags(): Promise<void> {
    isLoading.value = true;
    error.value = null;
    try {
      tags.value = await db.tags.toArray();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load tags';
      console.error('Failed to load tags:', e);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Add a new tag.
   */
  async function addTag(input: CreateTagInput): Promise<number | undefined> {
    error.value = null;
    
    // Check limit
    if (tags.value.length >= LIMITS.MAX_TAGS) {
      error.value = LIMIT_MESSAGES.TAGS;
      throw new Error(error.value);
    }
    
    try {
      const now = new Date();
      const id = await db.tags.add({
        ...input,
        createdAt: now,
        updatedAt: now,
      });
      await loadTags();
      return id;
    } catch (e) {
      if (!error.value) {
        error.value = e instanceof Error ? e.message : 'Failed to add tag';
      }
      console.error('Failed to add tag:', e);
      throw e;
    }
  }

  /**
   * Update an existing tag.
   */
  async function updateTag(id: number, updates: Partial<CreateTagInput>): Promise<void> {
    error.value = null;
    try {
      await db.tags.update(id, {
        ...updates,
        updatedAt: new Date(),
      });
      await loadTags();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update tag';
      console.error('Failed to update tag:', e);
    }
  }

  /**
   * Delete a tag.
   */
  async function deleteTag(id: number): Promise<void> {
    error.value = null;
    try {
      await db.tags.delete(id);
      await loadTags();
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete tag';
      console.error('Failed to delete tag:', e);
    }
  }

  /**
   * Get a tag by ID.
   */
  function getTagById(id: number): Tag | undefined {
    return tags.value.find(t => t.id === id);
  }

  async function clear() {
    await db.tags.clear();
    tags.value = [];
  }

  async function bulkAdd(data: Tag[]) {
    await db.tags.clear();
    if (data.length > 0) {
      await db.tags.bulkPut(data);
    }
    await loadTags();
  }

  return {
    tags,
    isLoading,
    error,
    loadTags,
    addTag,
    updateTag,
    deleteTag,
    getTagById,
    clear,
    bulkAdd,
  };
});

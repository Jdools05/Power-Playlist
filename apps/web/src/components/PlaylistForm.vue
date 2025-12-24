<!--
  PlaylistForm.vue
  
  Form component for creating and editing playlists.
  Supports both create and edit modes based on whether
  a playlist prop is provided.
-->
<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { usePlaylistsStore } from '../stores';
import type { Playlist } from '../types';

// Props for edit mode
const props = defineProps<{
  playlist?: Playlist | null;
}>();

// Events emitted to parent
const emit = defineEmits<{
  (e: 'saved'): void;
  (e: 'cancel'): void;
}>();

const playlistsStore = usePlaylistsStore();

// Form state
const name = ref('');
const description = ref('');
const isSubmitting = ref(false);

// Computed: determine if we're in edit mode
const isEditMode = computed(() => !!props.playlist?.id);
const formTitle = computed(() => isEditMode.value ? 'Edit Playlist' : 'Create Playlist');
const submitLabel = computed(() => isEditMode.value ? 'Save Changes' : 'Create Playlist');

/**
 * Watch for playlist prop changes and populate form.
 */
watch(
  () => props.playlist,
  (newPlaylist) => {
    if (newPlaylist) {
      name.value = newPlaylist.name;
      description.value = newPlaylist.description || '';
    } else {
      resetForm();
    }
  },
  { immediate: true }
);

/**
 * Reset form to initial state.
 */
function resetForm() {
  name.value = '';
  description.value = '';
}

/**
 * Handle form submission for create or update.
 */
async function handleSubmit() {
  // Validate required fields
  if (!name.value.trim()) {
    alert('Please enter a playlist name');
    return;
  }

  isSubmitting.value = true;

  try {
    if (isEditMode.value && props.playlist?.id) {
      // Update existing playlist
      await playlistsStore.updatePlaylist(props.playlist.id, {
        name: name.value.trim(),
        description: description.value.trim() || undefined,
      });
    } else {
      // Create new playlist
      await playlistsStore.addPlaylist({
        name: name.value.trim(),
        description: description.value.trim() || undefined,
        songIds: [],
      });
    }

    emit('saved');
    resetForm();
  } catch (error) {
    console.error('Failed to save playlist:', error);
  } finally {
    isSubmitting.value = false;
  }
}

/**
 * Handle cancel action.
 */
function handleCancel() {
  resetForm();
  emit('cancel');
}
</script>

<template>
  <div class="playlist-form">
    <h2>{{ formTitle }}</h2>
    
    <form @submit.prevent="handleSubmit">
      <!-- Playlist Name -->
      <div class="form-group">
        <label for="name">Playlist Name *</label>
        <input
          id="name"
          v-model="name"
          type="text"
          placeholder="e.g., Morning Workout Mix"
          required
          :disabled="isSubmitting"
        />
      </div>
      
      <!-- Description (optional) -->
      <div class="form-group">
        <label for="description">Description</label>
        <textarea
          id="description"
          v-model="description"
          placeholder="Add a description for your playlist..."
          rows="3"
          :disabled="isSubmitting"
        />
      </div>
      
      <!-- Form Actions -->
      <div class="form-actions">
        <button
          type="button"
          class="btn btn-secondary"
          @click="handleCancel"
          :disabled="isSubmitting"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Saving...' : submitLabel }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.playlist-form {
  padding: 1rem;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

h2 {
  margin: 0 0 1.5rem;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 1rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #555;
}

input,
textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  background: #fff;
  color: #2c3e50;
  font-family: inherit;
  transition: border-color 0.2s, box-shadow 0.2s;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.2);
}

input:disabled,
textarea:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
}

textarea {
  resize: vertical;
  min-height: 80px;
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
  transition: background-color 0.2s, transform 0.1s;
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

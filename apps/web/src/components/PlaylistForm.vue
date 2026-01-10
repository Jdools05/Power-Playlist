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
  (e: 'saved', playlist?: Playlist): void;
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
    let savedPlaylist: Playlist | undefined;
    
    if (isEditMode.value && props.playlist?.id) {
      // Update existing playlist
      await playlistsStore.updatePlaylist(props.playlist.id, {
        name: name.value.trim(),
        description: description.value.trim() || undefined,
      });
      savedPlaylist = playlistsStore.getPlaylistById(props.playlist.id);
    } else {
      // Create new playlist
      const playlistId = await playlistsStore.addPlaylist({
        name: name.value.trim(),
        description: description.value.trim() || undefined,
        songIds: [],
      });
      if (playlistId) {
        savedPlaylist = playlistsStore.getPlaylistById(playlistId);
      }
    }

    emit('saved', savedPlaylist);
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
  background-color: var(--color-background-soft);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid var(--color-border);
}

h2 {
  margin: 0 0 1.5rem;
  color: var(--color-heading);
}

.form-group {
  margin-bottom: 1rem;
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
  background-color: var(--color-background);
  color: var(--color-text);
  font-family: inherit;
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
  background-color: var(--color-background-mute);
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
  background-color: var(--color-primary);
  color: var(--color-text-inverted);
}

.btn-primary:hover:not(:disabled) {
  background-color: var(--color-primary-hover);
}

.btn-secondary {
  background-color: var(--color-secondary);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background-color: var(--color-secondary-hover);
}
</style>

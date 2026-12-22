<!--
  PlaylistForm.vue

  Form for creating and editing playlists.
-->
<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { usePlaylistsStore } from '../stores';
import type { Playlist } from '../types';
import AppIcon from './AppIcon.vue';

const props = defineProps<{
  playlist?: Playlist | null;
}>();

const emit = defineEmits<{
  (e: 'saved', playlist?: Playlist): void;
  (e: 'cancel'): void;
}>();

const playlistsStore = usePlaylistsStore();

const name = ref('');
const description = ref('');
const isSubmitting = ref(false);

const isEditMode = computed(() => !!props.playlist?.id);
const formTitle = computed(() => (isEditMode.value ? 'Edit playlist' : 'New playlist'));
const submitLabel = computed(() => (isEditMode.value ? 'Save changes' : 'Create playlist'));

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

function resetForm() {
  name.value = '';
  description.value = '';
}

async function handleSubmit() {
  if (!name.value.trim()) {
    alert('Please enter a playlist name');
    return;
  }

  isSubmitting.value = true;

  try {
    let savedPlaylist: Playlist | undefined;

    if (isEditMode.value && props.playlist?.id) {
      await playlistsStore.updatePlaylist(props.playlist.id, {
        name: name.value.trim(),
        description: description.value.trim() || undefined,
      });
      savedPlaylist = playlistsStore.getPlaylistById(props.playlist.id);
    } else {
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

function handleCancel() {
  resetForm();
  emit('cancel');
}
</script>

<template>
  <div class="page-shell form-page">
    <button type="button" class="btn btn-ghost back-link" @click="handleCancel">
      <AppIcon name="arrow-left" :size="16" />
      <span>Back</span>
    </button>

    <div class="form-card">
      <h1 class="form-title">{{ formTitle }}</h1>

      <form @submit.prevent="handleSubmit">
        <div class="form-field">
          <label class="form-label" for="name">Playlist name *</label>
          <input
            id="name"
            v-model="name"
            type="text"
            class="form-input"
            placeholder="Morning HIIT mix"
            required
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-field">
          <label class="form-label" for="description">Description</label>
          <textarea
            id="description"
            v-model="description"
            class="form-textarea"
            placeholder="Optional notes on tempo, flow, or class focus"
            rows="3"
            :disabled="isSubmitting"
          />
        </div>

        <div class="form-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isSubmitting"
            @click="handleCancel"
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
  </div>
</template>

<style scoped>
.form-page {
  max-width: 640px;
}

.back-link {
  padding-left: 0.4rem;
  margin-bottom: 0.75rem;
}

.form-card {
  padding: 1.5rem;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.form-title {
  font-size: 1.375rem;
  font-weight: 700;
  margin-bottom: 1.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.form-textarea {
  resize: vertical;
  min-height: 88px;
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

<!--
  CompactNav.vue
  
  Compact navigation bar for secondary pages.
  Shows minimal navigation with back button.
-->
<script setup lang="ts">
import { useSongsStore, usePlaylistsStore, useAuthStore } from '../stores';

const emit = defineEmits<{
  (e: 'navigate', view: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings'): void;
}>();

const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();
const authStore = useAuthStore();

defineProps<{
  currentSection?: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings';
  title?: string;
}>();
</script>

<template>
  <header class="compact-nav">
    <div class="nav-content">
      <div class="title-section">
        <h2>{{ title || '🎵 Power Playlist' }}</h2>
      </div>
      <div class="nav-actions">
        <div v-if="authStore.isAuthenticated && authStore.user" class="user-info">
          <img v-if="authStore.user.avatarUrl" :src="authStore.user.avatarUrl" alt="User avatar" class="avatar">
          <span>{{ authStore.user.name }}</span>
        </div>
        <nav class="nav-links">
          <button
            class="nav-link"
            :class="{ active: currentSection === 'playlists' }"
            @click="emit('navigate', 'playlists')"
            title="Playlists"
          >
            📋 <span class="nav-label">Playlists</span> <span class="badge">{{ playlistsStore.playlists.length }}</span>
          </button>
          <button
            class="nav-link"
            :class="{ active: currentSection === 'songs' }"
            @click="emit('navigate', 'songs')"
            title="Song Library"
          >
            🎵 <span class="nav-label">Songs</span> <span class="badge">{{ songsStore.songs.length }}</span>
          </button>
          <button
            class="nav-link"
            :class="{ active: currentSection === 'tags' }"
            @click="emit('navigate', 'tags')"
            title="Tags"
          >
            🏷️ <span class="nav-label">Tags</span>
          </button>
          <button
            class="nav-link"
            :class="{ active: currentSection === 'classes' }"
            @click="emit('navigate', 'classes')"
            title="Exercise Classes"
          >
            💪 <span class="nav-label">Classes</span>
          </button>
          <button
            class="nav-link"
            :class="{ active: currentSection === 'settings' }"
            @click="emit('navigate', 'settings')"
            title="Settings"
          >
            ⚙️ <span class="nav-label">Settings</span>
          </button>
        </nav>
      </div>
    </div>
  </header>
</template>

<style scoped>
.compact-nav {
  background: var(--color-background);
  border-bottom: 2px solid var(--color-border);
  padding: 0.75rem 0; /* Adjusted padding to allow content to control horizontal padding */
  margin-bottom: 1rem;
}

.nav-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 800px;
  margin: 0 auto;
  gap: 1rem;
  padding: 0 1rem; /* Added horizontal padding */
}

.title-section h2 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--color-heading);
  font-weight: 600;
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
}

.nav-links {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.5rem 0.75rem;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.nav-link:hover {
  background: var(--color-background-soft);
  border-color: var(--color-border-hover);
}

.nav-link.active {
  background: var(--color-primary);
  color: var(--color-text-inverted);
  border-color: var(--color-primary-hover);
}

.nav-link.active .badge {
  background: rgba(255, 255, 255,.3);
  color: var(--color-text-inverted);
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 0.4rem;
  background: var(--color-secondary);
  border-radius: 10px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text);
}

@media (max-width: 700px) {
  .user-info span {
    display: none;
  }
  .nav-label {
    display: none;
  }
}

@media (max-width: 600px) {
  .nav-content {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }
  
  .title-section h2 {
    font-size: 1.1rem;
    text-align: center;
  }
  
  .nav-actions {
    justify-content: center;
  }
}
</style>

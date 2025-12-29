<!--
  CompactNav.vue
  
  Compact navigation bar for secondary pages.
  Shows minimal navigation with back button.
-->
<script setup lang="ts">
import { useSongsStore, usePlaylistsStore, useAuthStore } from '../stores';

const emit = defineEmits<{
  (e: 'navigate', view: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings'): void;
  (e: 'sync'): void;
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
      <div class="nav-left">
        <h2>{{ title || '🎵 Power Playlist' }}</h2>
      </div>

      <nav class="nav-center">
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
      </nav>

      <div class="nav-right">
        <div v-if="authStore.isAuthenticated && authStore.user" class="user-info">
          <img v-if="authStore.user.avatarUrl" :src="authStore.user.avatarUrl" alt="User avatar" class="avatar">
          <span>{{ authStore.user.name }}</span>
        </div>
        <button
          class="nav-link"
          :class="{ active: currentSection === 'settings' }"
          @click="emit('navigate', 'settings')"
          title="Settings"
        >
          ⚙️ <span class="nav-label">Settings</span>
        </button>
        <button
          class="nav-link sync-btn"
          @click="emit('sync')"
          title="Sync Data"
        >
          🔄 <span class="nav-label">Sync</span>
        </button>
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
  max-width: 1200px; /* Increased max-width for better use of space */
  margin: 0 auto;
  gap: 1rem;
  padding: 0 1rem;
}

.nav-left h2 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--color-heading);
  font-weight: 600;
  white-space: nowrap; /* Prevent title wrap */
}

.nav-center {
  display: flex;
  justify-content: center;
  flex: 1; /* Allows it to take up available space */
  gap: 0.5rem;
  flex-wrap: wrap; /* Allow navigation items to wrap on smaller screens */
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 1rem;
  white-space: nowrap; /* Prevent user info/buttons from wrapping */
}

.sync-btn {
  background-color: var(--color-success);
  color: var(--color-text-inverted);
  border-color: var(--color-success);
}

.sync-btn:hover {
  background-color: var(--color-success);
  border-color: var(--color-success);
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

@media (max-width: 768px) {
  .nav-content {
    flex-wrap: wrap;
    justify-content: center;
  }

  .nav-left {
    flex-basis: 100%;
    text-align: center;
  }

  .nav-center {
    order: 3; /* Move nav to the bottom when wrapped */
    flex-basis: 100%;
    margin-top: 1rem;
  }

  .nav-right {
    flex-basis: 100%;
    justify-content: center;
    margin-top: 1rem;
    gap: 0.5rem;
  }

  .nav-left h2 {
    font-size: 1.1rem;
  }

  .nav-link {
    padding: 0.5rem 0.75rem;
    font-size: 0.85rem;
  }

  .user-info span {
    display: none; /* Hide user name on smaller screens */
  }
}

@media (max-width: 480px) {
  .nav-center {
    flex-direction: column;
    align-items: stretch;
  }

  .nav-link {
    width: 100%;
    justify-content: center;
  }
}
</style>

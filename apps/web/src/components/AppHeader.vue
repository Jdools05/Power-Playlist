<!--
  AppHeader.vue
  
  Global navigation header for the Power Playlist app.
  Provides navigation links to main sections.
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
}>();
</script>

<template>
  <header class="app-header">
    <div class="header-top">
      <h1>🎵 Power Playlist</h1>
      <div class="header-right">
        <div v-if="authStore.isAuthenticated && authStore.user" class="user-info">
          <img v-if="authStore.user.avatarUrl" :src="authStore.user.avatarUrl" alt="User avatar" class="avatar">
          <span>{{ authStore.user.name }}</span>
        </div>
        <button
          class="nav-btn"
          :class="{ active: currentSection === 'settings' }"
          @click="emit('navigate', 'settings')"
        >
          ⚙️ Settings
        </button>
      </div>
      <p class="tagline">Your offline-first exercise playlist manager</p>
    </div>
    
    <nav class="header-nav">
      <button
        class="nav-btn"
        :class="{ active: currentSection === 'playlists' }"
        @click="emit('navigate', 'playlists')"
      >
        📋 Playlists
        <span class="badge">{{ playlistsStore.playlists.length }}</span>
      </button>
      <button
        class="nav-btn"
        :class="{ active: currentSection === 'songs' }"
        @click="emit('navigate', 'songs')"
      >
        🎵 Song Library
        <span class="badge">{{ songsStore.songs.length }}</span>
      </button>
      <button
        class="nav-btn"
        :class="{ active: currentSection === 'tags' }"
        @click="emit('navigate', 'tags')"
      >
        🏷️ Tags
      </button>
      <button
        class="nav-btn"
        :class="{ active: currentSection === 'classes' }"
        @click="emit('navigate', 'classes')"
      >
        💪 Classes
      </button>
      <button
        class="nav-btn sync-btn"
        @click="emit('sync')"
      >
        🔄 Sync
      </button>
    </nav>
  </header>
</template>

<style scoped>
.app-header {
  padding: 1.5rem 0 1rem;
  border-bottom: 2px solid var(--color-border);
  margin-bottom: 1.5rem;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1rem;
  padding-right: 1rem;
}

.header-top {
  text-align: center;
  margin-bottom: 1rem;
  position: relative;
}
.header-right {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 1rem;
}
.user-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
}
.header-top h1 {
  margin: 0;
  font-size: 2rem;
  color: var(--color-heading);
}
.tagline {
  margin: 0.5rem 0 0;
  color: var(--color-text-light);
  font-size: 0.95rem;
}
.header-nav {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
}
.nav-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  background: var(--color-background-soft);
  border: 2px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 500;
  color: var(--color-text);
  cursor: pointer;
  transition: all 0.2s;
}
.nav-btn:hover {
  background: var(--color-background-mute);
  border-color: var(--color-border-hover);
}
.nav-btn.active {
  background: var(--color-primary);
  color: var(--color-text-inverted);
  border-color: var(--color-primary-hover);
}
.nav-btn.active .badge {
  background: rgba(255, 255, 255, 0.3);
  color: var(--color-text-inverted);
}
.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 0.5rem;
  background: var(--color-secondary);
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text);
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

@media (max-width: 600px) {
  .app-header {
    padding-left: 0.5rem;
    padding-right: 0.5rem;
  }
  .header-top h1 {
    font-size: 1.5rem;
  }
  
  .tagline {
    font-size: 0.85rem;
  }
  
  .header-nav {
    gap: 0.25rem;
  }
  
  .nav-btn {
    padding: 0.5rem 0.75rem;
    font-size: 0.85rem;
  }
}
</style>

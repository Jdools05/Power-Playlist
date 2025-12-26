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
  border-bottom: 2px solid #e0e0e0;
  margin-bottom: 1.5rem;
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
  color: #2c3e50;
}
.tagline {
  margin: 0.5rem 0 0;
  color: #888;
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
  background: #f8f9fa;
  border: 2px solid transparent;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 500;
  color: #495057;
  cursor: pointer;
  transition: all 0.2s;
}
.nav-btn:hover {
  background: #e9ecef;
  border-color: #dee2e6;
}
.nav-btn.active {
  background: #3498db;
  color: white;
  border-color: #2980b9;
}
.nav-btn.active .badge {
  background: rgba(255, 255, 255, 0.3);
  color: white;
}
.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 0.5rem;
  background: #e9ecef;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #495057;
}

.sync-btn {
  background-color: #2ecc71;
  color: white;
  border-color: #27ae60;
}

.sync-btn:hover {
  background-color: #27ae60;
  border-color: #27ae60;
}

@media (max-width: 600px) {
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

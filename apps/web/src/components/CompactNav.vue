<!--
  CompactNav.vue
  
  Compact navigation bar for secondary pages.
  Shows minimal navigation with back button.
-->
<script setup lang="ts">
import { useSongsStore, usePlaylistsStore } from '../stores';

const emit = defineEmits<{
  (e: 'navigate', view: 'playlists' | 'songs' | 'tags' | 'classes'): void;
}>();

const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();

defineProps<{
  currentSection?: 'playlists' | 'songs' | 'tags' | 'classes';
  title?: string;
}>();
</script>

<template>
  <header class="compact-nav">
    <div class="nav-content">
      <div class="title-section">
        <h2>{{ title || '🎵 Power Playlist' }}</h2>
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
      </nav>
    </div>
  </header>
</template>

<style scoped>
.compact-nav {
  background: #fff;
  border-bottom: 2px solid #e0e0e0;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.nav-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 800px;
  margin: 0 auto;
  gap: 1rem;
}

.title-section h2 {
  margin: 0;
  font-size: 1.25rem;
  color: #2c3e50;
  font-weight: 600;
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
  color: #495057;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.nav-link:hover {
  background: #f8f9fa;
  border-color: #dee2e6;
}

.nav-link.active {
  background: #3498db;
  color: white;
  border-color: #2980b9;
}

.nav-link.active .badge {
  background: rgba(255, 255, 255, 0.3);
  color: white;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 0.4rem;
  background: #e9ecef;
  border-radius: 10px;
  font-size: 0.7rem;
  font-weight: 600;
  color: #495057;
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
  
  .nav-links {
    justify-content: center;
    gap: 0.25rem;
  }
  
  .nav-link {
    padding: 0.4rem 0.6rem;
    font-size: 0.8rem;
  }
  
  .nav-label {
    display: none;
  }
}
</style>

<!--
  CompactNav.vue
  
  Compact navigation bar for secondary pages.
  Shows minimal navigation with back button.
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { useSongsStore, usePlaylistsStore, useAuthStore } from '../stores';

const emit = defineEmits<{
  (e: 'navigate', view: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings' | 'spotify'): void;
}>();

const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();
const authStore = useAuthStore();

defineProps<{
  currentSection?: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings' | 'spotify';
  title?: string;
}>();

const isExpanded = ref(false);

function toggleExpanded() {
  isExpanded.value = !isExpanded.value;
}

watch(isExpanded, (expanded) => {
  if (expanded) {
    document.body.classList.add('nav-expanded');
  } else {
    document.body.classList.remove('nav-expanded');
  }
});
</script>

<template>
  <header class="compact-nav" :class="{ 'is-expanded': isExpanded }">
    <button class="collapse-toggle" @click="toggleExpanded" aria-label="Toggle navigation">
      <span class="toggle-text">
        <span class="toggle-label">{{ title || '🎵 Power Playlist' }}</span>
        <span class="toggle-nav-hint">• Navigation</span>
      </span>
      <span class="toggle-icon">{{ isExpanded ? '▼' : '▲' }}</span>
    </button>
    
    <div class="nav-content" :class="{ 'is-collapsed': !isExpanded }">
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
        <button
          class="nav-link"
          :class="{ active: currentSection === 'spotify' }"
          @click="emit('navigate', 'spotify')"
          title="Spotify Sandbox"
        >
          🎧 <span class="nav-label">Spotify</span>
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
      </div>
    </div>
  </header>
</template>

<style scoped>
.compact-nav {
  background: var(--color-background);
  border-bottom: 2px solid var(--color-border);
  padding: 0.5rem 0;
  margin-bottom: 0.5rem;
  position: relative;
}

.collapse-toggle {
  display: none;
}

.nav-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0;
  padding: 0 1rem;
  position: relative;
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
  gap: 0.5rem;
  flex-wrap: nowrap;
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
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

@media (max-width: 1000px) {
  .compact-nav {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: auto;
    margin-bottom: 0;
    border-bottom: none;
    border-top: 2px solid var(--color-border);
    padding: 0;
    background: var(--color-background);
    box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.1);
    z-index: 1000;
    transition: all 0.3s ease;
  }

  .collapse-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 0.6rem 1rem;
    background: var(--color-background-soft);
    border: none;
    border-bottom: 1px solid var(--color-border);
    cursor: pointer;
    transition: background-color 0.2s;
    gap: 1rem;
  }

  .collapse-toggle:hover {
    background: var(--color-background-mute);
  }

  .toggle-text {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1;
    overflow: hidden;
  }

  .toggle-label {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--color-heading);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .toggle-nav-hint {
    font-size: 0.75rem;
    color: var(--color-text-light);
    white-space: nowrap;
  }

  .toggle-icon {
    font-size: 0.8rem;
    color: var(--color-text);
    flex-shrink: 0;
  }

  .nav-content {
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    max-height: 400px;
    overflow-y: auto;
    transition: max-height 0.3s ease, opacity 0.3s ease, padding 0.3s ease;
  }

  .nav-content.is-collapsed {
    max-height: 0;
    opacity: 0;
    padding: 0 1rem;
    overflow: hidden;
  }

  .nav-left {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .nav-left h2 {
    font-size: 1rem;
    margin: 0;
  }

  .nav-center {
    position: static;
    transform: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    width: 100%;
  }

  .nav-center .nav-link:nth-child(3),
  .nav-center .nav-link:nth-child(4),
  .nav-center .nav-link:nth-child(5) {
    grid-column: span 1;
  }

  .nav-right {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
  }

  .nav-link {
    flex-direction: row;
    justify-content: center;
    padding: 1rem;
    font-size: 1rem;
    gap: 0.5rem;
    min-height: 48px;
    white-space: nowrap;
  }

  .nav-right .nav-link {
    flex: 0 0 auto;
  }

  .nav-label {
    font-size: 0.9rem;
  }

  .badge {
    font-size: 0.75rem;
    min-width: 20px;
    height: 20px;
    padding: 0 0.4rem;
  }

  .user-info {
    font-size: 0.85rem;
    justify-content: center;
  }

  .user-info span {
    display: inline;
  }

  .avatar {
    width: 24px;
    height: 24px;
  }
}
</style>

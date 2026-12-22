<!--
  CompactNav.vue

  Persistent navigation bar: sticky top bar on desktop,
  fixed bottom tab bar on mobile screens.
-->
<script setup lang="ts">
import { storeToRefs } from 'pinia';
import {
  useSongsStore,
  usePlaylistsStore,
  useAuthStore,
  useThemeStore,
  useNotificationsStore,
} from '../stores';
import AppIcon from './AppIcon.vue';

const emit = defineEmits<{
  (e: 'navigate', view: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings'): void;
}>();

defineProps<{
  currentSection?: 'playlists' | 'songs' | 'tags' | 'classes' | 'settings';
}>();

const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();
const authStore = useAuthStore();
const themeStore = useThemeStore();
const notificationsStore = useNotificationsStore();
const { isDarkMode } = storeToRefs(themeStore);

async function toggleTheme() {
  const nextValue = !isDarkMode.value;
  await themeStore.setDarkMode(nextValue);

  if (!authStore.isAuthenticated) {
    return;
  }

  try {
    await authStore.updateDarkModePreference(nextValue);
  } catch (error) {
    console.error('Failed to sync dark mode preference:', error);
    notificationsStore.showNotification(
      'Theme saved locally, failed to sync to your account.',
      'error'
    );
  }
}
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <button
        type="button"
        class="brand"
        @click="emit('navigate', 'playlists')"
        aria-label="Power Playlist home"
      >
        <span class="brand-mark">
          <AppIcon name="brand" :size="18" />
        </span>
        <span class="brand-name">Power Playlist</span>
      </button>

      <nav class="desktop-nav" aria-label="Primary navigation">
        <button
          type="button"
          class="nav-item"
          :class="{ active: currentSection === 'playlists' }"
          @click="emit('navigate', 'playlists')"
        >
          <span>Playlists</span>
          <span class="nav-count tabular">{{ playlistsStore.playlists.length }}</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: currentSection === 'songs' }"
          @click="emit('navigate', 'songs')"
        >
          <span>Songs</span>
          <span class="nav-count tabular">{{ songsStore.songs.length }}</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: currentSection === 'tags' }"
          @click="emit('navigate', 'tags')"
        >
          <span>Tags</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: currentSection === 'classes' }"
          @click="emit('navigate', 'classes')"
        >
          <span>Classes</span>
        </button>
      </nav>

      <div class="header-actions">
        <button
          type="button"
          class="btn-icon theme-toggle"
          @click="toggleTheme"
          :aria-label="isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'"
          :title="isDarkMode ? 'Light mode' : 'Dark mode'"
        >
          <AppIcon :name="isDarkMode ? 'sun' : 'moon'" :size="18" />
        </button>

        <button
          type="button"
          class="nav-item settings-btn"
          :class="{ active: currentSection === 'settings' }"
          @click="emit('navigate', 'settings')"
          title="Settings"
        >
          <img
            v-if="authStore.isAuthenticated && authStore.user?.avatarUrl"
            :src="authStore.user.avatarUrl"
            :alt="authStore.user.name || 'User avatar'"
            class="avatar"
          />
          <AppIcon v-else name="settings" :size="17" />
          <span class="settings-label">Settings</span>
        </button>
      </div>
    </div>
  </header>

  <nav class="mobile-nav" aria-label="Primary navigation">
    <button
      type="button"
      class="mobile-tab"
      :class="{ active: currentSection === 'playlists' }"
      @click="emit('navigate', 'playlists')"
    >
      <AppIcon name="playlists" :size="20" />
      <span>Playlists</span>
    </button>
    <button
      type="button"
      class="mobile-tab"
      :class="{ active: currentSection === 'songs' }"
      @click="emit('navigate', 'songs')"
    >
      <AppIcon name="music" :size="20" />
      <span>Songs</span>
    </button>
    <button
      type="button"
      class="mobile-tab"
      :class="{ active: currentSection === 'tags' }"
      @click="emit('navigate', 'tags')"
    >
      <AppIcon name="tag" :size="20" />
      <span>Tags</span>
    </button>
    <button
      type="button"
      class="mobile-tab"
      :class="{ active: currentSection === 'classes' }"
      @click="emit('navigate', 'classes')"
    >
      <AppIcon name="classes" :size="20" />
      <span>Classes</span>
    </button>
    <button
      type="button"
      class="mobile-tab"
      :class="{ active: currentSection === 'settings' }"
      @click="emit('navigate', 'settings')"
    >
      <AppIcon name="settings" :size="20" />
      <span>Settings</span>
    </button>
  </nav>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.header-inner {
  max-width: var(--content-max);
  height: var(--nav-height);
  margin: 0 auto;
  padding: 0 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.25rem 0;
  border: none;
  background: transparent;
  color: var(--color-heading);
  cursor: pointer;
  flex-shrink: 0;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  background-color: var(--color-primary-solid);
  color: #ffffff;
}

.brand-name {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  white-space: nowrap;
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex: 1;
  min-width: 0;
}

.nav-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.75rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-light);
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-item:hover {
  background-color: var(--color-background-subtle);
  color: var(--color-heading);
}

.nav-item.active {
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
  font-weight: 600;
}

.nav-count {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.nav-item.active .nav-count {
  color: var(--color-primary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
}

.mobile-nav {
  display: none;
}

@media (max-width: 768px) {
  .header-inner {
    height: 52px;
    padding: 0 1rem;
  }

  .desktop-nav,
  .settings-btn {
    display: none;
  }

  .mobile-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 50;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    height: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background-color: var(--color-surface);
    border-top: 1px solid var(--color-border);
  }

  .mobile-tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    padding: 0.35rem 0.15rem;
    border: none;
    background: transparent;
    color: var(--color-text-muted);
    font-size: 0.6875rem;
    font-weight: 500;
    cursor: pointer;
    transition: color 0.15s ease;
  }

  .mobile-tab.active {
    color: var(--color-primary);
    font-weight: 600;
  }
}
</style>

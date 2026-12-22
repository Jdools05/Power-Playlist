<script setup lang="ts">
import { onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/authStore';
import {
  useThemeStore,
  useSongsStore,
  usePlaylistsStore,
  useClassesStore,
  useTagsStore,
  useNotificationsStore,
  useSpotifyStore,
} from '../stores';
import { API_BASE_URL } from '../config';
import AppIcon from './AppIcon.vue';

const authStore = useAuthStore();
const themeStore = useThemeStore();
const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const notificationsStore = useNotificationsStore();
const spotifyStore = useSpotifyStore();
const { isDarkMode } = storeToRefs(themeStore);

function login() {
  window.location.href = `${API_BASE_URL}/auth/google`;
}

async function connectSpotify() {
  spotifyStore.connect();
}

async function disconnectSpotify() {
  try {
    await spotifyStore.disconnect();
    notificationsStore.showNotification('Spotify disconnected successfully', 'success');
  } catch (error) {
    console.error('Error disconnecting Spotify:', error);
    notificationsStore.showNotification('Failed to disconnect Spotify', 'error');
  }
}

onMounted(() => {
  console.log('API_BASE_URL:', API_BASE_URL);
});

async function logout() {
  await authStore.logout();
}

async function handleThemeChange() {
  await themeStore.setDarkMode(isDarkMode.value);

  if (!authStore.isAuthenticated) {
    return;
  }

  try {
    await authStore.updateDarkModePreference(isDarkMode.value);
  } catch (error) {
    console.error('Failed to sync dark mode preference:', error);
    notificationsStore.showNotification(
      'Dark mode preference was saved locally but failed to sync to your account.',
      'error'
    );
  }
}

async function handleSync() {
  try {
    if (authStore.isAuthenticated) {
      await playlistsStore.syncWithServer();
    }

    const payload = {
      songs: songsStore.songs,
      playlists: [],
      classes: classesStore.classes,
      tags: tagsStore.tags,
    };

    const response = await fetch(`${API_BASE_URL}/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const fetchResponse = await fetch(`${API_BASE_URL}/data`, {
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    if (fetchResponse.ok) {
      const data = await fetchResponse.json();
      await songsStore.bulkAdd({ songs: data.songs });
      await classesStore.bulkAdd(data.classes);
      await tagsStore.bulkAdd(data.tags);
    }

    notificationsStore.showNotification('Data synced successfully', 'success');
  } catch (error) {
    console.error('Failed to sync data:', error);
    notificationsStore.showNotification(
      'Failed to sync data. Please check your connection and authentication.',
      'error'
    );
  }
}
</script>

<template>
  <div class="page-shell settings-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Appearance, cloud sync, and account connections</p>
      </div>
    </div>

    <div class="settings-list">
      <section class="setting-row">
        <div class="setting-meta">
          <h2>Appearance</h2>
          <p>Switch between light and dark theme.</p>
        </div>
        <label class="toggle-control">
          <input v-model="isDarkMode" type="checkbox" @change="handleThemeChange" />
          <span class="toggle-track" aria-hidden="true">
            <span class="toggle-thumb"></span>
          </span>
          <span class="toggle-label">{{ isDarkMode ? 'Dark mode' : 'Light mode' }}</span>
        </label>
      </section>

      <section class="setting-row">
        <div class="setting-meta">
          <h2>Data sync</h2>
          <p v-if="authStore.isAuthenticated">
            Playlists sync automatically on load. Use manual sync for songs, tags, and classes.
          </p>
          <p v-else>
            Sign in with Google to sync your library across devices. Local data is stored in this
            browser.
          </p>
        </div>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="!authStore.isAuthenticated"
          @click="handleSync"
        >
          <AppIcon name="refresh" :size="15" />
          <span>Sync now</span>
        </button>
      </section>

      <section v-if="authStore.isAuthenticated" class="setting-row">
        <div class="setting-meta">
          <h2>Spotify</h2>
          <p v-if="spotifyStore.isChecking">Checking Spotify connection...</p>
          <template v-else-if="spotifyStore.isConnected">
            <p class="status-connected">
              <AppIcon name="spotify" :size="14" />
              <span>Connected. Search and import tracks when adding songs or playlists.</span>
            </p>
          </template>
          <p v-else>
            Connect Spotify to search tracks, import playlists, and sync track order.
          </p>
        </div>
        <div v-if="!spotifyStore.isChecking">
          <button
            v-if="spotifyStore.isConnected"
            type="button"
            class="btn btn-secondary"
            @click="disconnectSpotify"
          >
            Disconnect
          </button>
          <button v-else type="button" class="btn btn-spotify" @click="connectSpotify">
            <AppIcon name="spotify" :size="15" />
            <span>Connect Spotify</span>
          </button>
        </div>
      </section>

      <section class="setting-row">
        <template v-if="authStore.isAuthenticated && authStore.user">
          <div class="user-summary">
            <img
              v-if="authStore.user.avatarUrl"
              :src="authStore.user.avatarUrl"
              alt="User avatar"
              class="avatar"
            />
            <div class="setting-meta">
              <h2>{{ authStore.user.name }}</h2>
              <p>{{ authStore.user.email }}</p>
            </div>
          </div>
          <button type="button" class="btn btn-secondary" @click="logout">Sign out</button>
        </template>
        <template v-else>
          <div class="setting-meta">
            <h2>Account</h2>
            <p>You are working offline with local browser storage.</p>
          </div>
          <button type="button" class="btn btn-primary" @click="login">
            Sign in with Google
          </button>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  max-width: 720px;
}

.settings-list {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 1.25rem;
  border-bottom: 1px solid var(--color-border);
}

.setting-row:last-child {
  border-bottom: none;
}

.setting-meta {
  flex: 1;
  min-width: 0;
}

.setting-meta h2 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
  margin: 0 0 0.25rem;
}

.setting-meta p {
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-text-light);
}

.status-connected {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--color-spotify) !important;
  font-weight: 500;
}

.user-summary {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex: 1;
  min-width: 0;
}

.avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--color-border);
  flex-shrink: 0;
}

.toggle-control {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  cursor: pointer;
  flex-shrink: 0;
}

.toggle-control input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.toggle-track {
  position: relative;
  width: 40px;
  height: 22px;
  border-radius: 999px;
  background-color: var(--color-background-mute);
  border: 1px solid var(--color-border-strong);
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.toggle-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  transition: transform 0.18s ease;
}

.toggle-control input:checked + .toggle-track {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.toggle-control input:checked + .toggle-track .toggle-thumb {
  transform: translateX(18px);
  border-color: transparent;
}

.toggle-control input:focus-visible + .toggle-track {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.toggle-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text);
  min-width: 72px;
}

@media (max-width: 600px) {
  .setting-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.9rem;
  }
}
</style>

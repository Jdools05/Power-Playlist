
<script setup lang="ts">
import { useAuthStore } from '../stores/authStore';
import { useThemeStore, useSongsStore, usePlaylistsStore, useClassesStore, useTagsStore, useNotificationsStore } from '../stores'; // Import from barrel file
import { API_BASE_URL } from '../config';
import * as spotifyApi from '../services/spotifyApiClient';
import { storeToRefs } from 'pinia'; // Import storeToRefs
import { onMounted, ref } from 'vue';

const authStore = useAuthStore();
const themeStore = useThemeStore();
const songsStore = useSongsStore();
const playlistsStore = usePlaylistsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const notificationsStore = useNotificationsStore();
const { isDarkMode } = storeToRefs(themeStore); // Destructure isDarkMode reactively

// Spotify connection state
const isSpotifyConnected = ref(false);
const checkingSpotify = ref(true);

function login() {
  window.location.href = `${API_BASE_URL}/auth/google`;
}

async function checkSpotifyConnection() {
  checkingSpotify.value = true;
  try {
    isSpotifyConnected.value = await spotifyApi.isSpotifyConnected();
  } catch (error) {
    console.error('Error checking Spotify connection:', error);
    isSpotifyConnected.value = false;
  } finally {
    checkingSpotify.value = false;
  }
}

function connectSpotify() {
  spotifyApi.connectSpotify();
}

async function disconnectSpotify() {
  try {
    await spotifyApi.disconnectSpotify();
    isSpotifyConnected.value = false;
    notificationsStore.showNotification('Spotify disconnected successfully', 'success');
  } catch (error) {
    console.error('Error disconnecting Spotify:', error);
    notificationsStore.showNotification('Failed to disconnect Spotify', 'error');
  }
}

onMounted(async () => {
  console.log('API_BASE_URL:', API_BASE_URL);
  if (authStore.isAuthenticated) {
    await checkSpotifyConnection();
  }
});

async function logout() {
  await authStore.logout();
}

async function handleSync() {
  console.log('Syncing data to the backend...');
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

    const result = await response.json();
    console.log('Sync successful:', result);
    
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
    
    notificationsStore.showNotification('Data synced successfully!', 'success');
  } catch (error) {
    console.error('Failed to sync data:', error);
    notificationsStore.showNotification('Failed to sync data. Please check your connection and authentication.', 'error');
  }
}
</script>

<template>
  <div class="settings-page">

    <div class="theme-settings setting-section">
      <h3>Theme</h3>
      <label class="toggle-switch">
        <input type="checkbox" v-model="isDarkMode" @change="themeStore.toggleDarkMode">
        <span class="slider round"></span>
        <span>Dark Mode</span>
      </label>
    </div>

    <div class="setting-section">
      <h3>Data Sync</h3>
      <div v-if="authStore.isAuthenticated">
        <p>Playlists sync automatically on app load with timestamp-based conflict resolution.</p>
        <p>Use this button to manually sync songs, tags, and classes.</p>
        <button @click="handleSync" class="btn btn-success">Sync Now</button>
      </div>
      <div v-else>
        <p>Please sign in to enable data sync.</p>
        <button class="btn btn-success" disabled>Sync Now</button>
      </div>
    </div>

    <div class="setting-section" v-if="authStore.isAuthenticated">
      <h3>Spotify Integration</h3>
      <div v-if="checkingSpotify">
        <p>Checking Spotify connection...</p>
      </div>
      <div v-else-if="isSpotifyConnected">
        <p class="spotify-connected">✓ Spotify connected</p>
        <p>You can now search and import tracks from Spotify when creating songs.</p>
        <button @click="disconnectSpotify" class="btn btn-secondary">Disconnect Spotify</button>
      </div>
      <div v-else>
        <p>Connect your Spotify account to search and import tracks directly when creating songs.</p>
        <button @click="connectSpotify" class="btn btn-primary">Connect Spotify</button>
      </div>
    </div>

    <div v-if="authStore.isAuthenticated && authStore.user" class="user-profile setting-section">
      <h3>User Profile</h3>
      <img v-if="authStore.user.avatarUrl" :src="authStore.user.avatarUrl" alt="User avatar" class="avatar" />
      <div>
        <p><strong>Name:</strong> {{ authStore.user.name }}</p>
        <p><strong>Email:</strong> {{ authStore.user.email }}</p>
      </div>
      <button @click="logout" class="btn btn-secondary">Logout</button>
    </div>
    <div v-else class="setting-section">
      <h3>Authentication</h3>
      <p>You are not signed in.</p>
      <button @click="login" class="btn btn-primary">Login with Google</button>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  padding: 0 1rem;
  max-width: 800px;
  margin: 0 auto;
}

.setting-section {
  background-color: var(--color-background-soft);
  padding: 1.5rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05); /* Keep as is for now, works in both */
}

.setting-section h3 {
  margin-top: 0;
  margin-bottom: 1rem;
  color: var(--color-heading);
  font-size: 1.25rem;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 0.5rem;
}

.setting-section p {
  color: var(--color-text);
  margin-bottom: 1rem;
}

.spotify-connected {
  color: var(--color-success);
  font-weight: 600;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}
.user-profile div {
  flex-grow: 1;
}
.user-profile button {
  margin-left: auto;
}

.avatar {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--color-border-hover);
}
.btn {
  padding: 0.75rem 1.25rem;
  border: none;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.1s;
}
.btn-primary {
  background: var(--color-primary);
  color: var(--color-text-inverted);
}
.btn-primary:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}
.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-text);
}
.btn-secondary:hover {
  background: var(--color-secondary-hover);
  transform: translateY(-1px);
}
.btn-success {
  background: var(--color-success);
  color: var(--color-text-inverted);
}
.btn-success:hover {
  background: var(--color-success-hover);
  transform: translateY(-1px);
}
.btn:disabled {
  background-color: var(--color-disabled);
  cursor: not-allowed;
  transform: none;
}

/* Toggle Switch Styles */
.toggle-switch {
  position: relative;
  display: inline-flex; /* Changed to inline-flex to align span text */
  align-items: center; /* Vertically align items */
  width: 140px; /* Adjust width to accommodate text */
  height: 24px;
}

.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  width: 40px; /* Fixed width for the slider itself */
  bottom: 0;
  background-color: var(--color-secondary); /* Use variable */
  transition: .4s;
  border-radius: 24px;
  border: 1px solid var(--color-heading); /* Changed border to match inner switch */
}

.slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 4px;
  bottom: 4px;
  background-color: var(--color-heading); /* Changed to an even darker variable */
  transition: .4s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: var(--color-primary); /* Use variable */
  border-color: var(--color-primary); /* Ensure border matches checked background */
}

input:focus + .slider {
  border-color: var(--color-primary); /* Change border color on focus */
  box-shadow: 0 0 0 3px var(--color-primary-soft); /* Enhance box-shadow for better visibility */
}

input:checked + .slider:before {
  transform: translateX(16px);
}

/* Text next to the toggle switch */
.toggle-switch span:last-child {
  margin-left: 48px; /* Space for the slider */
  color: var(--color-text); /* Ensure text is visible */
}
</style>

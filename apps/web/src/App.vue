<!--
  App.vue - Root component for Power Playlist PWA
  
  This component manages the main application layout and view state.
  It coordinates between playlist list, detail, and form views.
-->
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { usePlaylistsStore, useSongsStore, useClassesStore, useTagsStore, useAuthStore } from './stores';
import { useNotificationsStore } from './stores/notificationsStore';
import CompactNav from './components/CompactNav.vue';
import PlaylistList from './components/PlaylistList.vue';
import PlaylistForm from './components/PlaylistForm.vue';
import PlaylistDetail from './components/PlaylistDetail.vue';
import SongForm from './components/SongForm.vue';
import SongLibrary from './components/SongLibrary.vue';
import SongEdit from './components/SongEdit.vue';
import TagManager from './components/TagManager.vue';
import ExerciseClassManager from './components/ExerciseClassManager.vue';
import Notification from './components/Notification.vue';
import Settings from './components/Settings.vue';
import { API_BASE_URL } from './config';
import type { Playlist, Song } from './types';

// Store instances
const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const notificationsStore = useNotificationsStore();
const authStore = useAuthStore();

// View state management
type ViewState = 'list' | 'create-playlist' | 'edit-playlist' | 'playlist-detail' | 'add-song' | 'song-library' | 'edit-song' | 'manage-tags' | 'manage-classes' | 'settings';
type MainSection = 'playlists' | 'songs' | 'tags' | 'classes' | 'settings';
const currentView = ref<ViewState>('list');
const currentSection = ref<MainSection>('playlists');

// Currently selected/editing playlist
const selectedPlaylist = ref<Playlist | null>(null);

// Currently selected/editing song
const selectedSong = ref<Song | null>(null);

// Track if initial data has loaded
const isInitialized = ref(false);

// Compute title for the header
const headerTitle = computed(() => {
  switch (currentView.value) {
    case 'list':
      return '🎵 Power Playlist';
    case 'create-playlist':
      return 'New Playlist';
    case 'edit-playlist':
      return 'Edit Playlist';
    case 'playlist-detail':
      return selectedPlaylist.value?.name || 'Playlist Detail';
    case 'add-song':
      return 'New Song';
    case 'song-library':
      return 'Song Library';
    case 'edit-song':
      return 'Edit Song';
    case 'manage-tags':
      return 'Manage Tags';
    case 'manage-classes':
      return 'Manage Classes';
    case 'settings':
      return 'Settings';
    default:
      return 'Power Playlist';
  }
});

// Compute current section based on view
const activeSection = computed<MainSection>(() => {
  if (currentView.value === 'manage-tags') return 'tags';
  if (currentView.value === 'manage-classes') return 'classes';
  if (['song-library', 'edit-song', 'add-song'].includes(currentView.value)) return 'songs';
  if (currentView.value === 'settings') return 'settings';
  return 'playlists';
});

/**
 * Load all data from IndexedDB on mount.
 */
onMounted(async () => {
  await Promise.all([
    playlistsStore.loadPlaylists(),
    songsStore.loadAll(),
    classesStore.loadClasses(),
    tagsStore.loadTags(),
    authStore.fetchUser(),
  ]);
  isInitialized.value = true;
});

/**
 * Gather all data from stores and send to the backend.
 */
async function handleSync() {
  console.log('Syncing data to the backend...');
  try {
    const payload = {
      songs: songsStore.songs,
      playlists: playlistsStore.playlists,
      classes: classesStore.classes,
      tags: tagsStore.tags,
      choreographies: songsStore.choreographies,
    };

    const response = await fetch(`${API_BASE_URL}/api/v1/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    console.log('Sync successful:', result);
    notificationsStore.showNotification('Data synced successfully!', 'success');
  } catch (error) {
    console.error('Failed to sync data:', error);
    notificationsStore.showNotification('Failed to sync data. See console for details.', 'error');
  }
}

/**
 * Navigate to create playlist form.
 */
function showCreatePlaylist() {
  selectedPlaylist.value = null;
  currentView.value = 'create-playlist';
}

/**
 * Navigate to edit playlist form.
 */
function showEditPlaylist(playlist: Playlist) {
  selectedPlaylist.value = playlist;
  currentView.value = 'edit-playlist';
}

/**
 * Navigate to playlist detail view.
 */
function showPlaylistDetail(playlist: Playlist) {
  selectedPlaylist.value = playlist;
  currentView.value = 'playlist-detail';
}

/**
 * Navigate to add song form.
 */
function showAddSong() {
  currentView.value = 'add-song';
}

/**
 * Navigate to edit song form.
 */
function showEditSong(song: Song) {
  selectedSong.value = song;
  currentView.value = 'edit-song';
}

/**
 * Navigate to tag manager.
 */
function showManageTags() {
  currentView.value = 'manage-tags';
}

/**
 * Navigate to settings page.
 */
function showSettings() {
  currentView.value = 'settings';
}

/**
 * Handle navigation from header.
 */
function handleNavigation(section: MainSection) {
  currentSection.value = section;
  selectedPlaylist.value = null;
  selectedSong.value = null;
  
  if (section === 'playlists') {
    currentView.value = 'list';
  } else if (section === 'songs') {
    currentView.value = 'song-library';
  } else if (section === 'tags') {
    currentView.value = 'manage-tags';
  } else if (section === 'classes') {
    currentView.value = 'manage-classes';
  } else if (section === 'settings') {
    currentView.value = 'settings';
  }
}

/**
 * Return to playlist list.
 */
function backToList() {
  selectedPlaylist.value = null;
  currentView.value = 'list';
}

/**
 * Handle form saved - refresh and return to appropriate view.
 */
function handlePlaylistSaved() {
  if (currentView.value === 'edit-playlist' && selectedPlaylist.value?.id) {
    // After editing, return to detail view
    const updated = playlistsStore.getPlaylistById(selectedPlaylist.value.id);
    if (updated) {
      selectedPlaylist.value = updated;
      currentView.value = 'playlist-detail';
    } else {
      backToList();
    }
  } else {
    backToList();
  }
}

/**
 * Handle song saved - return to previous view.
 */
function handleSongSaved() {
  if (currentView.value === 'edit-song') {
    // After editing, return to song library
    currentView.value = 'song-library';
  } else if (selectedPlaylist.value) {
    currentView.value = 'playlist-detail';
  } else {
    backToList();
  }
}

/**
 * Handle form cancel.
 */
function handleCancel() {
  if (currentView.value === 'edit-song') {
    currentView.value = 'song-library';
  } else if (selectedPlaylist.value && currentView.value !== 'create-playlist') {
    currentView.value = 'playlist-detail';
  } else {
    backToList();
  }
}
</script>

<template>
  <div class="app">
    <Notification />
    <CompactNav
      v-if="isInitialized"
      :current-section="activeSection"
      @navigate="handleNavigation"
      @sync="handleSync"
      :title="headerTitle"
    />

    <!-- Main Content -->
    <main class="app-main">
      <!-- Loading State -->
      <div v-if="!isInitialized" class="loading-screen">
        <p>Loading your playlists...</p>
      </div>

      <!-- Playlist List View -->
      <template v-else-if="currentView === 'list'">
        <div class="action-bar">
          <button class="btn btn-primary" @click="showCreatePlaylist">
            + New Playlist
          </button>
        </div>
        <PlaylistList
          @edit="showEditPlaylist"
          @select="showPlaylistDetail"
        />
      </template>

      <!-- Create Playlist Form -->
      <template v-else-if="currentView === 'create-playlist'">
        <PlaylistForm
          @saved="handlePlaylistSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Edit Playlist Form -->
      <template v-else-if="currentView === 'edit-playlist'">
        <PlaylistForm
          :playlist="selectedPlaylist"
          @saved="handlePlaylistSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Playlist Detail View -->
      <template v-else-if="currentView === 'playlist-detail' && selectedPlaylist">
        <PlaylistDetail
          :playlist="selectedPlaylist"
          @back="backToList"
          @add-song="showAddSong"
        />
      </template>

      <!-- Add Song Form -->
      <template v-else-if="currentView === 'add-song'">
        <SongForm
          @saved="handleSongSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Song Library -->
      <template v-else-if="currentView === 'song-library'">
        <SongLibrary
          @edit="showEditSong"
          @add-song="showAddSong"
          @manage-tags="showManageTags"
        />
      </template>

      <!-- Edit Song Form -->
      <template v-else-if="currentView === 'edit-song' && selectedSong">
        <SongEdit
          :song="selectedSong"
          @saved="handleSongSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Tag Manager -->
      <template v-else-if="currentView === 'manage-tags'">
        <TagManager />
      </template>

      <!-- Exercise Class Manager -->
      <template v-else-if="currentView === 'manage-classes'">
        <ExerciseClassManager />
      </template>

      <!-- Settings -->
      <template v-else-if="currentView === 'settings'">
        <Settings />
      </template>
    </main>

    <!-- Footer -->
    <footer class="app-footer">
      <p>
        📱 Works offline • 
        💾 {{ songsStore.songs.length }} songs • 
        📋 {{ playlistsStore.playlists.length }} playlists
      </p>
    </footer>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* Main content */
.app-main {
  flex: 1;
  padding: 0 0 1rem;
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}

.loading-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  color: var(--color-text-light);
}

/* Action bar */
.action-bar {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
  padding: 0 1rem; /* Add padding here for alignment */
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

.btn:active {
  transform: scale(0.98);
}

.btn-primary {
  background: var(--color-primary);
  color: var(--color-text-inverted);
}

.btn-primary:hover {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-text);
}

.btn-secondary:hover {
  background: var(--color-secondary-hover);
}

/* Footer */
.app-footer {
  text-align: center;
  padding: 1rem 0;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-light);
  font-size: 0.85rem;
  margin: 0 auto;
  max-width: 800px;
  width: 100%;
}

.app-footer p {
  margin: 0;
}
</style>


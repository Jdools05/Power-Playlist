<!--
  App.vue - Root component for Power Playlist PWA
  
  This component manages the main application layout and view state.
  It coordinates between playlist list, detail, and form views.
-->
<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePlaylistsStore, useSongsStore, useClassesStore, useTagsStore, useAuthStore, useSpotifyStore } from './stores';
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
import ConflictResolutionModal from './components/ConflictResolutionModal.vue';
import SyncStatus from './components/SyncStatus.vue';
import type { Playlist, Song } from './types';

// Router and route
const router = useRouter();
const route = useRoute();

// Store instances
const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const authStore = useAuthStore();
const spotifyStore = useSpotifyStore();
// Track if initial data has loaded
const isInitialized = ref(false);

// Currently selected/editing playlist (derived from route)
const selectedPlaylist = computed(() => {
  const id = route.params.id;
  if (!id || Array.isArray(id)) return null;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;
  return playlistsStore.getPlaylistById(numId);
});

// Currently selected/editing song (derived from route)
const selectedSong = computed(() => {
  const id = route.params.id;
  if (!id || Array.isArray(id)) return null;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;
  return songsStore.songs.find(s => s.id === numId);
});

// Compute title for the header based on route
const headerTitle = computed(() => {
  switch (route.name) {
    case 'playlists':
      return '🎵 Power Playlist';
    case 'playlist-create':
      return 'New Playlist';
    case 'playlist-edit':
      return 'Edit Playlist';
    case 'playlist-detail':
      return selectedPlaylist.value?.name || 'Playlist Detail';
    case 'song-create':
      return 'New Song';
    case 'songs':
      return 'Song Library';
    case 'song-edit':
      return 'Edit Song';
    case 'tags':
      return 'Manage Tags';
    case 'classes':
      return 'Manage Classes';
    case 'settings':
      return 'Settings';
    default:
      return 'Power Playlist';
  }
});

// Compute current section based on route meta
const activeSection = computed(() => {
  return route.meta.section as 'playlists' | 'songs' | 'tags' | 'classes' | 'settings' || 'playlists';
});

/**
 * Load all data from IndexedDB on mount.
 */
onMounted(async () => {
  await authStore.fetchUser();
  
  if (authStore.user) {
    await playlistsStore.syncWithServer();
  } else {
    await playlistsStore.loadPlaylists();
  }
  
  await Promise.all([
    songsStore.loadAll(),
    classesStore.loadClasses(),
    tagsStore.loadTags(),
  ]);
  
  // Check Spotify connection if user is authenticated
  if (authStore.isAuthenticated) {
    await spotifyStore.checkConnection();
  }
  
  isInitialized.value = true;
});

watch(
  () => authStore.isAuthenticated,
  async (isAuthenticated, wasAuthenticated) => {
    if (isAuthenticated && !spotifyStore.lastChecked) {
      await spotifyStore.checkConnection();
    }

    if (!isAuthenticated && wasAuthenticated) {
      spotifyStore.reset();
    }
  }
);

/**
 * Navigate to create playlist form.
 */
function showCreatePlaylist() {
  router.push('/playlists/new');
}

/**
 * Navigate to edit playlist form.
 */
function showEditPlaylist(playlist: Playlist) {
  if (!playlist.id) {
    console.error('Cannot edit playlist without ID');
    return;
  }
  router.push(`/playlists/${playlist.id}/edit`);
}

/**
 * Navigate to playlist detail view.
 */
function showPlaylistDetail(playlist: Playlist) {
  if (!playlist.id) {
    console.error('Cannot navigate to playlist without ID');
    return;
  }
  router.push(`/playlists/${playlist.id}`);
}

/**
 * Navigate to add song form.
 */
function showAddSong() {
  router.push('/songs/new');
}

/**
 * Navigate to edit song form.
 */
function showEditSong(song: Song) {
  if (!song.id) {
    console.error('Cannot edit song without ID');
    return;
  }
  router.push(`/songs/${song.id}/edit`);
}

/**
 * Navigate to tag manager.
 */
function showManageTags() {
  router.push('/tags');
}

/**
 * Handle navigation from header.
 */
function handleNavigation(section: string) {
  router.push(`/${section}`);
}

/**
 * Return to playlist list.
 */
function backToList() {
  router.push('/playlists');
}

/**
 * Handle form saved - refresh and return to appropriate view.
 */
function handlePlaylistSaved(playlist?: Playlist) {
  if (route.name === 'playlist-edit' && playlist?.id) {
    // After editing, return to detail view
    router.push(`/playlists/${playlist.id}`);
  } else if (playlist?.id) {
    // After creating, go to detail view
    router.push(`/playlists/${playlist.id}`);
  } else {
    backToList();
  }
}

/**
 * Handle song saved - return to previous view.
 */
function handleSongSaved() {
  router.push('/songs');
}

/**
 * Handle form cancel.
 */
function handleCancel() {
  router.back();
}
</script>

<template>
  <div class="app">
    <Notification />
    <ConflictResolutionModal />
    <SyncStatus />
    <CompactNav
      v-if="isInitialized"
      :current-section="activeSection"
      @navigate="handleNavigation"
      :title="headerTitle"
    />

    <!-- Main Content -->
    <main class="app-main">
      <!-- Loading State -->
      <div v-if="!isInitialized" class="loading-screen">
        <p>Loading your playlists...</p>
      </div>

      <!-- Playlist List View -->
      <template v-else-if="route.name === 'playlists'">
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
      <template v-else-if="route.name === 'playlist-create'">
        <PlaylistForm
          @saved="handlePlaylistSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Edit Playlist Form -->
      <template v-else-if="route.name === 'playlist-edit'">
        <PlaylistForm
          v-if="selectedPlaylist || !route.params.id"
          :playlist="selectedPlaylist"
          @saved="handlePlaylistSaved"
          @cancel="handleCancel"
        />
        <div v-else class="loading-screen">
          <p>Loading playlist...</p>
        </div>
      </template>

      <!-- Playlist Detail View -->
      <template v-else-if="route.name === 'playlist-detail'">
        <PlaylistDetail
          v-if="selectedPlaylist"
          :playlist="selectedPlaylist"
          @back="backToList"
          @add-song="showAddSong"
        />
        <div v-else class="loading-screen">
          <p>Playlist not found</p>
        </div>
      </template>

      <!-- Add Song Form -->
      <template v-else-if="route.name === 'song-create'">
        <SongForm
          @saved="handleSongSaved"
          @cancel="handleCancel"
        />
      </template>

      <!-- Song Library -->
      <template v-else-if="route.name === 'songs'">
        <SongLibrary
          @edit="showEditSong"
          @add-song="showAddSong"
          @manage-tags="showManageTags"
        />
      </template>

      <!-- Edit Song Form -->
      <template v-else-if="route.name === 'song-edit'">
        <SongEdit
          v-if="selectedSong"
          :song="selectedSong"
          @saved="handleSongSaved"
          @cancel="handleCancel"
        />
        <div v-else class="loading-screen">
          <p>Loading song...</p>
        </div>
      </template>

      <!-- Tag Manager -->
      <template v-else-if="route.name === 'tags'">
        <TagManager />
      </template>

      <!-- Exercise Class Manager -->
      <template v-else-if="route.name === 'classes'">
        <ExerciseClassManager />
      </template>

      <!-- Settings -->
      <template v-else-if="route.name === 'settings'">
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

@media (max-width: 1000px) {
  .app-main {
    padding-top: 1rem;
    padding-bottom: 36px;
  }

  :global(body.nav-expanded) .app-main {
    padding-bottom: 229px;
  }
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

@media (max-width: 1000px) {
  .app-footer {
    margin-bottom: 36px;
  }
}

.app-footer p {
  margin: 0;
}
</style>

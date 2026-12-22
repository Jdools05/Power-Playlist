<!--
  App.vue - Root component for Power Playlist PWA

  Manages the main application shell, route views, and global overlays.
-->
<script setup lang="ts">
import { ref, onMounted, computed, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  usePlaylistsStore,
  useSongsStore,
  useClassesStore,
  useTagsStore,
  useAuthStore,
  useSpotifyStore,
} from './stores';
import CompactNav from './components/CompactNav.vue';
import PlaylistList from './components/PlaylistList.vue';
import Notification from './components/Notification.vue';
import SyncStatus from './components/SyncStatus.vue';
import type { Playlist, Song } from './types';

const PlaylistForm = defineAsyncComponent(() => import('./components/PlaylistForm.vue'));
const PlaylistDetail = defineAsyncComponent(() => import('./components/PlaylistDetail.vue'));
const SongForm = defineAsyncComponent(() => import('./components/SongForm.vue'));
const SongLibrary = defineAsyncComponent(() => import('./components/SongLibrary.vue'));
const SongEdit = defineAsyncComponent(() => import('./components/SongEdit.vue'));
const TagManager = defineAsyncComponent(() => import('./components/TagManager.vue'));
const ExerciseClassManager = defineAsyncComponent(
  () => import('./components/ExerciseClassManager.vue')
);
const Settings = defineAsyncComponent(() => import('./components/Settings.vue'));
const ConflictResolutionModal = defineAsyncComponent(
  () => import('./components/ConflictResolutionModal.vue')
);

const router = useRouter();
const route = useRoute();

const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const authStore = useAuthStore();
const spotifyStore = useSpotifyStore();

const isInitialized = ref(false);

const selectedPlaylist = computed(() => {
  const id = route.params.id;
  if (!id || Array.isArray(id)) return null;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;
  return playlistsStore.getPlaylistById(numId);
});

const selectedSong = computed(() => {
  const id = route.params.id;
  if (!id || Array.isArray(id)) return null;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;
  return songsStore.songs.find((s) => s.id === numId);
});

const activeSection = computed(() => {
  return (
    (route.meta.section as 'playlists' | 'songs' | 'tags' | 'classes' | 'settings') ||
    'playlists'
  );
});

onMounted(async () => {
  await authStore.fetchUser();

  if (!authStore.isAuthenticated) {
    await Promise.all([
      playlistsStore.loadPlaylists(),
      songsStore.loadAll(),
      classesStore.loadClasses(),
      tagsStore.loadTags(),
    ]);
  } else {
    spotifyStore.setConnected(!!authStore.user?.spotifyConnected);
  }

  isInitialized.value = true;
});

watch(
  () => authStore.isAuthenticated,
  async (isAuthenticated, wasAuthenticated) => {
    if (isAuthenticated && !spotifyStore.lastChecked) {
      spotifyStore.setConnected(!!authStore.user?.spotifyConnected);
    }

    if (!isAuthenticated && wasAuthenticated) {
      spotifyStore.reset();
    }
  }
);

function showCreatePlaylist() {
  router.push('/playlists/new');
}

function showEditPlaylist(playlist: Playlist) {
  if (!playlist.id) {
    console.error('Cannot edit playlist without ID');
    return;
  }
  router.push(`/playlists/${playlist.id}/edit`);
}

function showPlaylistDetail(playlist: Playlist) {
  if (!playlist.id) {
    console.error('Cannot navigate to playlist without ID');
    return;
  }
  router.push(`/playlists/${playlist.id}`);
}

function showAddSong() {
  router.push('/songs/new');
}

function showEditSong(song: Song) {
  if (!song.id) {
    console.error('Cannot edit song without ID');
    return;
  }
  router.push(`/songs/${song.id}/edit`);
}

function showManageTags() {
  router.push('/tags');
}

function handleNavigation(section: string) {
  router.push(`/${section}`);
}

function backToList() {
  router.push('/playlists');
}

function handlePlaylistSaved(playlist?: Playlist) {
  if (playlist?.id) {
    router.push(`/playlists/${playlist.id}`);
  } else {
    backToList();
  }
}

function handleSongSaved() {
  router.push('/songs');
}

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
      :current-section="activeSection"
      @navigate="handleNavigation"
    />

    <main class="app-main">
      <div v-if="!isInitialized" class="loading-screen">
        <p>Loading library...</p>
      </div>

      <template v-else-if="route.name === 'playlists'">
        <PlaylistList
          @create="showCreatePlaylist"
          @edit="showEditPlaylist"
          @select="showPlaylistDetail"
        />
      </template>

      <template v-else-if="route.name === 'playlist-create'">
        <PlaylistForm
          @saved="handlePlaylistSaved"
          @cancel="handleCancel"
        />
      </template>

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

      <template v-else-if="route.name === 'song-create'">
        <SongForm
          @saved="handleSongSaved"
          @cancel="handleCancel"
        />
      </template>

      <template v-else-if="route.name === 'songs'">
        <SongLibrary
          @edit="showEditSong"
          @add-song="showAddSong"
          @manage-tags="showManageTags"
        />
      </template>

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

      <template v-else-if="route.name === 'tags'">
        <TagManager />
      </template>

      <template v-else-if="route.name === 'classes'">
        <ExerciseClassManager />
      </template>

      <template v-else-if="route.name === 'settings'">
        <Settings />
      </template>
    </main>

    <footer class="app-footer">
      <div class="footer-inner">
        <span class="footer-status">
          {{ authStore.isAuthenticated ? 'Cloud sync enabled' : 'Local storage ready' }}
        </span>
        <div class="footer-counts tabular">
          <span>{{ playlistsStore.playlists.length }} playlists</span>
          <span>{{ songsStore.songs.length }} songs</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
  width: 100%;
  padding: 1.5rem 0 2.5rem;
}

.loading-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  color: var(--color-text-light);
  font-size: 0.9375rem;
}

.app-footer {
  position: sticky;
  bottom: 0;
  z-index: 30;
  margin-top: auto;
  height: var(--footer-height);
  border-top: 1px solid var(--color-border);
  background-color: var(--color-surface);
}

.footer-inner {
  max-width: var(--content-max);
  height: 100%;
  margin: 0 auto;
  padding: 0 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.footer-counts {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: var(--font-mono);
}

@media (max-width: 768px) {
  .app-main {
    padding: 1rem 0 1.5rem;
  }

  .app-footer {
    bottom: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px));
    margin-bottom: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px));
    height: 38px;
  }

  .footer-inner {
    padding: 0 1rem;
    font-size: 0.75rem;
  }
}
</style>

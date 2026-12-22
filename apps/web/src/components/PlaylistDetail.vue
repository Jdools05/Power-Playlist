<!--
  PlaylistDetail.vue
  
  Shows detailed view of a playlist with its songs.
  Allows adding/removing songs from the playlist.
-->
<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import draggable from 'vuedraggable';
import { usePlaylistsStore, useSongsStore, useClassesStore, useTagsStore, useNotificationsStore, useAuthStore, useSpotifyStore } from '../stores';
import type { Playlist, Song, Tag, SpotifyTrack } from '@power-playlist/shared';
import SongFilter from './SongFilter.vue';
import Modal from './Modal.vue';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';

// Props
const props = defineProps<{
  playlist: Playlist;
}>();

// Events
const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'add-song'): void;
}>();

const playlistsStore = usePlaylistsStore();
const songsStore = useSongsStore();
const classesStore = useClassesStore();
const tagsStore = useTagsStore();
const notificationsStore = useNotificationsStore();
const authStore = useAuthStore();
const spotifyStore = useSpotifyStore();

const selectedSongs = ref<number[]>([]);
const showSpotifyUpdateModal = ref(false);
const isUpdatingSpotifyPlaylist = ref(false);
const showSpotifyOverwriteModal = ref(false);
const isSyncingFromSpotify = ref(false);

// Screen width tracking
const isWideScreen = ref(false);
let mediaQueryList: MediaQueryList | null = null;

const handleResize = (event: MediaQueryListEvent) => {
  isWideScreen.value = event.matches;
};

onMounted(() => {
  mediaQueryList = window.matchMedia('(min-width: 1000px)');
  isWideScreen.value = mediaQueryList.matches;
  mediaQueryList.addEventListener('change', handleResize);
});

onUnmounted(() => {
  if (mediaQueryList) {
    mediaQueryList.removeEventListener('change', handleResize);
  }
});


// Get songs in this playlist
const playlistSongs = computed(() => {
  return playlistsStore.getPlaylistSongs(props.playlist.id!);
});

const linkedSpotifyTrackIds = computed(() =>
  playlistSongs.value
    .map(song => song.spotifyId)
    .filter((spotifyId): spotifyId is string => !!spotifyId)
);

const linkedSongsCount = computed(() => linkedSpotifyTrackIds.value.length);
const unlinkedSongsCount = computed(() => playlistSongs.value.length - linkedSongsCount.value);
const showSpotifyIndicators = computed(
  () => authStore.isAuthenticated && spotifyStore.isConnected
);
const hasSpotifyPlaylistLink = computed(() => !!props.playlist.spotifyPlaylistId);
const canManageSpotifyPlaylist = computed(() => showSpotifyIndicators.value);
const canPullFromSpotify = computed(
  () => canManageSpotifyPlaylist.value && hasSpotifyPlaylistLink.value
);
const spotifySyncActionLabel = computed(() =>
  hasSpotifyPlaylistLink.value ? '🔄 Update Spotify Playlist' : '🎧 Create Spotify Playlist'
);
const spotifySyncModalTitle = computed(() =>
  hasSpotifyPlaylistLink.value ? 'Update Spotify Playlist?' : 'Create Spotify Playlist?'
);
const spotifySyncModalDescription = computed(() =>
  hasSpotifyPlaylistLink.value
    ? 'This will modify your Spotify playlist to match this playlist\'s current order. Only songs linked to Spotify will be kept in Spotify after this update.'
    : 'This will create a new Spotify playlist from this playlist\'s current order. Only songs linked to Spotify will be added to Spotify.'
);

const playlistStats = computed(() => {
  const songs = playlistSongs.value;
  if (songs.length === 0) {
    return {
      majorityClass: 'N/A',
      tagUsage: [] as ({ id: number; name: string; color: string; count: number })[],
      weightCounts: {
        light: 0,
        normal: 0,
        heavy: 0,
        none: 0,
      },
    };
  }

  // Calculate majority class
  const classCounts: Record<number, number> = {};
  let maxClassCount = 0;
  let majorityClassId: number | null = null;

  songs.forEach(song => {
    song.classIds.forEach(classId => {
      classCounts[classId] = (classCounts[classId] || 0) + 1;
      if (classCounts[classId] > maxClassCount) {
        maxClassCount = classCounts[classId];
        majorityClassId = classId;
      }
    });
  });

  const majorityClass = majorityClassId
    ? classesStore.getClassById(majorityClassId)?.name || 'Unknown'
    : 'N/A';

  // Calculate tag usage
  const tagCounts: Record<number, number> = {};
  songs.forEach(song => {
    song.tagIds.forEach(tagId => {
      tagCounts[tagId] = (tagCounts[tagId] || 0) + 1;
    });
  });

  const tagUsage = Object.entries(tagCounts)
    .map(([tagId, count]) => {
      const tag = tagsStore.getTagById(Number(tagId));
      return tag ? { ...tag, count } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b!.count - a!.count);

  // Calculate weight category counts
  const weightCounts = {
    light: 0,
    normal: 0,
    heavy: 0,
    none: 0,
  };

  songs.forEach(song => {
    if (song.usesWeights && song.weightCategory) {
      weightCounts[song.weightCategory]++;
    } else {
      weightCounts.none++;
    }
  });

  return {
    majorityClass,
    tagUsage: tagUsage as ({ id: number; name: string; color: string; count: number })[],
    weightCounts,
  };
});

// Draggable songs list
const draggableSongs = ref<Song[]>([]);
const isDragging = ref(false);

watch(
  playlistSongs,
  newSongs => {
    if (!isDragging.value) {
      draggableSongs.value = [...newSongs];
    }
  },
  { immediate: true }
);

/**
 * Handle song reordering.
 */
async function onDragEnd() {
  if (props.playlist.id) {
    const newSongIds = draggableSongs.value.map(s => s.id!);
    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
  }
  isDragging.value = false;
}

function onDragStart() {
  isDragging.value = true;
}

/**
 * Move selected songs to the top of the playlist.
 */
async function snapToTop() {
  if (props.playlist.id && selectedSongs.value.length > 0) {
    const currentSongIds = draggableSongs.value.map(s => s.id!);
    
    const selectedIds = new Set(selectedSongs.value);
    
    const snappedSongs = currentSongIds.filter(id => selectedIds.has(id));
    const remainingSongs = currentSongIds.filter(id => !selectedIds.has(id));
    
    const newSongIds = [...snappedSongs, ...remainingSongs];
    
    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
    
    selectedSongs.value = [];
  }
}

// Select all songs
const selectAll = computed({
  get: () =>
    playlistSongs.value.length > 0 &&
    selectedSongs.value.length === playlistSongs.value.length,
  set: value => {
    if (value) {
      selectedSongs.value = playlistSongs.value.map(s => s.id!);
    } else {
      selectedSongs.value = [];
    }
  },
});

// Get available songs not in the playlist
const availableSongs = computed(() => {
  const songIdsInPlaylist = new Set(playlistSongs.value.map(s => s.id));
  return songsStore.songs.filter(
    song => song.id && !songIdsInPlaylist.has(song.id) && !song.deletedAt
  );
});

const filteredAvailableSongs = ref<Song[]>([]);

// Total duration
const totalDuration = computed(() => {
  if (!props.playlist.id) return '0:00';
  return playlistsStore.formatPlaylistDuration(props.playlist.id);
});

/**
 * Get class names for a song.
 */
function getClassNames(song: Song): string {
  return song.classIds
    .map(id => classesStore.getClassById(id)?.name)
    .filter(Boolean)
    .join(', ') || 'No classes';
}

function getWeightClass(category: string | undefined) {
  if (!category) return '';
  switch (category) {
    case 'light': return 'weight-light';
    case 'normal': return 'weight-normal';
    case 'heavy': return 'weight-heavy';
    default: return '';
  }
}

function getTags(tagIds: number[]): Tag[] {
  if (!tagIds) return [];
  return tagIds
    .map(id => tagsStore.tags.find(t => t.id === id))
    .filter(Boolean) as Tag[];
}

function capitalize(str: string | undefined) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const songsToAdd = ref<number[]>([]);

const selectedPlaylistSongs = computed(() => {
  if (selectedSongs.value.length === 0) {
    return [] as Song[];
  }

  const selectedSongIds = new Set(selectedSongs.value);
  return playlistSongs.value.filter(song => song.id && selectedSongIds.has(song.id));
});

const selectedAddSongs = computed(() => {
  if (songsToAdd.value.length === 0) {
    return [] as Song[];
  }

  return songsToAdd.value
    .map(songId => songsStore.getSongById(songId))
    .filter((song): song is Song => !!song && !song.deletedAt);
});

const selectedPlaylistSongCount = computed(() => selectedPlaylistSongs.value.length);
const selectedAddSongCount = computed(() => selectedAddSongs.value.length);
const selectedTotalSongCount = computed(
  () => selectedPlaylistSongCount.value + selectedAddSongCount.value
);

const selectedPlaylistDurationSeconds = computed(() =>
  selectedPlaylistSongs.value.reduce((total, song) => total + song.durationSeconds, 0)
);

const selectedAddDurationSeconds = computed(() =>
  selectedAddSongs.value.reduce((total, song) => total + song.durationSeconds, 0)
);

const selectedTotalDuration = computed(() =>
  songsStore.formatDuration(selectedPlaylistDurationSeconds.value + selectedAddDurationSeconds.value)
);

const selectedSongsSummaryLabel = computed(() => {
  if (selectedAddSongCount.value > 0 && selectedPlaylistSongCount.value > 0) {
    return `${selectedTotalSongCount.value} selected (${selectedAddSongCount.value} to add)`;
  }

  if (selectedAddSongCount.value > 0) {
    return `${selectedAddSongCount.value} selected to add`;
  }

  return `${selectedPlaylistSongCount.value} selected`;
});

/**
 * Add selected songs to the playlist.
 */
async function addSelectedToPlaylist() {
  if (props.playlist.id && songsToAdd.value.length > 0) {
    await playlistsStore.addSongsToPlaylist(props.playlist.id, songsToAdd.value);
    songsToAdd.value = [];
  }
}

/**
 * Remove a song from the playlist.
 */
async function removeFromPlaylist(songId: number) {
  if (props.playlist.id) {
    await playlistsStore.removeSongFromPlaylist(props.playlist.id, songId);
  }
}

/**
 * Remove selected songs from the playlist.
 */
async function removeSelectedFromPlaylist() {
  if (props.playlist.id && selectedSongs.value.length > 0) {
    await playlistsStore.removeSongsFromPlaylist(props.playlist.id, selectedSongs.value);
    selectedSongs.value = [];
  }
}

function openSpotifyUpdateModal() {
  showSpotifyUpdateModal.value = true;
}

function closeSpotifyUpdateModal() {
  showSpotifyUpdateModal.value = false;
}

function openSpotifyOverwriteModal() {
  if (!canPullFromSpotify.value) return;
  showSpotifyOverwriteModal.value = true;
}

function closeSpotifyOverwriteModal() {
  showSpotifyOverwriteModal.value = false;
}

async function fetchAllPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
  const tracks: SpotifyTrack[] = [];
  const limit = 50;
  let offset = 0;

  while (true) {
    const result = await spotifyApi.getPlaylistTracks(playlistId, limit, offset);
    tracks.push(...result.tracks);

    offset += result.limit;
    if (offset >= result.total || result.tracks.length === 0) {
      break;
    }
  }

  return tracks;
}

async function handleUpdateSpotifyPlaylist() {
  if (!canManageSpotifyPlaylist.value || !props.playlist.id) return;

  isUpdatingSpotifyPlaylist.value = true;
  try {
    if (props.playlist.spotifyPlaylistId) {
      await spotifyApi.updatePlaylistItems(
        props.playlist.spotifyPlaylistId,
        linkedSpotifyTrackIds.value
      );

      notificationsStore.showNotification(
        `Spotify playlist updated with ${linkedSongsCount.value} linked songs`,
        'success'
      );
    } else {
      const createResult = await spotifyApi.createPlaylist(
        props.playlist.name,
        props.playlist.description,
        linkedSpotifyTrackIds.value
      );

      await playlistsStore.updatePlaylist(props.playlist.id, {
        spotifyPlaylistId: createResult.playlistId,
      });

      notificationsStore.showNotification(
        `Spotify playlist created with ${linkedSongsCount.value} linked songs`,
        'success'
      );
    }

    closeSpotifyUpdateModal();
  } catch (error: any) {
    console.error('Failed to sync Spotify playlist:', error);
    if (error instanceof SpotifyAuthError) {
      spotifyStore.setConnected(false);
    }
    notificationsStore.showNotification(
      error?.message || 'Failed to sync Spotify playlist',
      'error'
    );
  } finally {
    isUpdatingSpotifyPlaylist.value = false;
  }
}

async function handleOverwriteLocalWithSpotify() {
  if (!canPullFromSpotify.value || !props.playlist.id || !props.playlist.spotifyPlaylistId) return;

  isSyncingFromSpotify.value = true;
  try {
    const spotifyTracks = await fetchAllPlaylistTracks(props.playlist.spotifyPlaylistId);

    const existingSongsBySpotifyId = new Map(
      songsStore.songs
        .filter(song => song.spotifyId)
        .map(song => [song.spotifyId as string, song])
    );

    let createdSongs = 0;
    for (const track of spotifyTracks) {
      const existingSong = existingSongsBySpotifyId.get(track.id);
      if (existingSong?.id) {
        continue;
      }

      const newSongId = await songsStore.addSong(
        {
          name: track.name,
          durationSeconds: track.durationSeconds,
          spotifyId: track.id,
          albumArtUrl: track.images[0]?.url,
          classIds: [],
          tagIds: [],
          usesWeights: false,
        },
        { skipSync: true }
      );

      const resolvedSong = newSongId
        ? songsStore.getSongById(newSongId)
        : songsStore.songs.find(song => song.spotifyId === track.id);

      if (resolvedSong?.id) {
        existingSongsBySpotifyId.set(track.id, resolvedSong);
        createdSongs += 1;
      }
    }

    if (authStore.isAuthenticated && createdSongs > 0) {
      await songsStore.syncToServer();
    }

    const currentSongsBySpotifyId = new Map(
      songsStore.songs
        .filter(song => song.spotifyId && song.id)
        .map(song => [song.spotifyId as string, song.id as number])
    );

    const spotifySongIdsInOrder = spotifyTracks
      .map(track => currentSongsBySpotifyId.get(track.id))
      .filter((id): id is number => typeof id === 'number');

    if (spotifySongIdsInOrder.length !== spotifyTracks.length) {
      throw new Error('Could not map all Spotify songs into local songs. Local playlist was not changed.');
    }

    await playlistsStore.updatePlaylist(props.playlist.id, {
      songIds: spotifySongIdsInOrder,
    });

    selectedSongs.value = [];
    notificationsStore.showNotification(
      `Local playlist overwritten from Spotify with ${spotifySongIdsInOrder.length} songs`,
      'success'
    );
    closeSpotifyOverwriteModal();
  } catch (error: any) {
    console.error('Failed to overwrite local playlist from Spotify:', error);
    if (error instanceof SpotifyAuthError) {
      spotifyStore.setConnected(false);
    }
    notificationsStore.showNotification(
      error?.message || 'Failed to overwrite local playlist from Spotify',
      'error'
    );
  } finally {
    isSyncingFromSpotify.value = false;
  }
}

defineExpose({
  selectedSongs,
  draggableSongs,
  onDragEnd,
});
</script>

<template>
  <div class="playlist-detail">
    <!-- Header -->
    <div class="header">
      <button class="btn-back" @click="emit('back')">
        ← Back
      </button>
      <div class="header-content" :class="{ 'wide-header': isWideScreen }">
        <div class="header-info">
          <div>
            <h2>{{ playlist.name }}</h2>
            <p v-if="playlist.description" class="description">
              {{ playlist.description }}
            </p>
            <div class="meta">
              <span>{{ playlistSongs.length }} songs</span>
              <span>•</span>
              <span>{{ totalDuration }}</span>
            </div>
            <p v-if="playlist.spotifyPlaylistId && showSpotifyIndicators" class="spotify-playlist-id">
              🎧 Spotify playlist ID: <code>{{ playlist.spotifyPlaylistId }}</code>
            </p>
          </div>
          <div v-if="isWideScreen" class="stat-item majority-class-item">
            <h5>Majority Class</h5>
            <p>{{ playlistStats.majorityClass }}</p>
          </div>
        </div>

        <!-- Stats for Wide Screen -->
        <div v-if="isWideScreen" class="stats-wide">
          <div class="stat-item">
            <h5>Tag Usage</h5>
            <div v-if="playlistStats.tagUsage.length > 0" class="tag-list-wide">
              <div
                v-for="tag in playlistStats.tagUsage"
                :key="tag.id"
                class="tag-stat"
              >
                <div class="tag-info">
                  <span
                    class="tag-color-dot"
                    :style="{ backgroundColor: tag.color }"
                  ></span>
                  <span>{{ tag.name }}</span>
                </div>
                <span class="tag-count" style="padding-left: 0.5rem;">{{ tag.count }}</span>
              </div>
            </div>
            <p v-else>No tags</p>
          </div>
          <div class="stat-item">
            <h5>Weight Usage</h5>
            <div class="weight-list-wide">
              <div
                v-for="(count, category) in playlistStats.weightCounts"
                :key="category"
                class="weight-stat"
                :class="getWeightClass(category)"
              >
                <span>{{ capitalize(category) }}: {{ count }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Stats for Small Screen -->
    <details v-if="!isWideScreen" class="playlist-stats-container">
      <summary>View Playlist Stats</summary>
      <section class="stats-section">
        <div class="stats-content">
          <div class="stat-item">
            <h5>Majority Class</h5>
            <p>{{ playlistStats.majorityClass }}</p>
          </div>
          <div class="stat-item">
            <h5>Tag Usage</h5>
            <div v-if="playlistStats.tagUsage.length > 0" class="tag-list">
              <div
                v-for="tag in playlistStats.tagUsage"
                :key="tag.id"
                class="tag-stat"
              >
                <div class="tag-info">
                  <span
                    class="tag-color-dot"
                    :style="{ backgroundColor: tag.color }"
                  ></span>
                  <span>{{ tag.name }}</span>
                </div>
                <span class="tag-count" style="padding-left: 0.5rem;">{{ tag.count }}</span>
              </div>
            </div>
            <p v-else>No tags used in this playlist.</p>
          </div>
          <div class="stat-item">
            <h5>Weight Usage</h5>
            <div class="weight-list">
              <div
                v-for="(count, category) in playlistStats.weightCounts"
                :key="category"
                class="weight-stat"
                :class="getWeightClass(category)"
              >
                <span>{{ capitalize(category) }}: {{ count }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </details>

    <!-- Songs in Playlist -->
    <section class="section">
      <div v-if="canManageSpotifyPlaylist" class="spotify-sync-action-row">
        <button
          class="btn btn-spotify-sync"
          @click="openSpotifyUpdateModal"
        >
          {{ spotifySyncActionLabel }}
        </button>
        <button
          v-if="canPullFromSpotify"
          class="btn btn-spotify-pull"
          @click="openSpotifyOverwriteModal"
        >
          ⬇️ Sync from Spotify (Overwrite Local)
        </button>
      </div>

      <h3>Songs in Playlist</h3>

      <!-- Actions bar -->
      <div class="actions-bar">
        <div class="button-group">
          <button
            class="btn btn-primary"
            @click="snapToTop"
            :disabled="selectedSongs.length === 0"
          >
            Snap to Top
          </button>
          <button
            class="btn btn-danger"
            @click="removeSelectedFromPlaylist"
            :disabled="selectedSongs.length === 0"
          >
            Remove Selected
          </button>
        </div>
        <div class="selection-controls">
          <input type="checkbox" id="select-all" v-model="selectAll" />
          <label for="select-all">Select All</label>
        </div>
      </div>
      
      <div v-if="playlistSongs.length === 0" class="empty">
        <p>No songs in this playlist yet.</p>
      </div>
      
      <draggable
        v-else
        v-model="draggableSongs"
        class="song-list"
        item-key="id"
        handle=".handle"
        @start="onDragStart"
        @end="onDragEnd"
      >
        <template #item="{ element: song, index }">
          <div
            class="song-item"
            :class="{ selected: selectedSongs.includes(song.id!) }"
            @click="() => {
              const idx = selectedSongs.indexOf(song.id!);
              if (idx > -1) {
                selectedSongs.splice(idx, 1);
              } else {
                selectedSongs.push(song.id!);
              }
            }"
          >
            <div class="handle" @click.stop>⠿</div>
            <span class="song-number">{{ index + 1 }}</span>
            <div v-if="song.albumArtUrl" class="song-album-art">
              <img :src="song.albumArtUrl" :alt="song.name" />
            </div>
            <div v-else class="song-album-art-placeholder">
              🎵
            </div>
            <div class="song-info">
              <span class="song-name">{{ song.name }}</span>
              <div class="song-meta">
                <span>
                  ⏱️ {{ songsStore.formatDuration(song.durationSeconds) }}
                </span>
                <span
                  v-if="song.usesWeights"
                  class="weights"
                  :class="getWeightClass(song.weightCategory)"
                >
                  🏋️ {{ capitalize(song.weightCategory) }}
                </span>
                <span class="classes">
                  📚 {{ getClassNames(song) }}
                </span>
                <span
                  v-if="song.spotifyId && showSpotifyIndicators"
                  class="spotify-link"
                  :title="`Spotify ID: ${song.spotifyId}`"
                >
                  🎧 Spotify linked
                </span>
                <span class="tags">
                  🏷️
                  <span v-if="getTags(song.tagIds).length === 0">No tags</span>
                  <span
                    v-for="tag in getTags(song.tagIds)"
                    :key="tag.id"
                    class="tag-pill"
                    :style="{ backgroundColor: tag.color }"
                  >
                    {{ tag.name }}
                  </span>
                </span>
              </div>
            </div>
            <button
              class="btn-icon btn-remove"
              @click.stop="removeFromPlaylist(song.id!)"
              title="Remove from playlist"
            >
              ✕
            </button>
          </div>
        </template>
      </draggable>
    </section>

    <!-- Add Songs Section -->
    <section class="section">
      <div class="section-header">
        <h3>Add Songs</h3>
        <div class="button-group">
          <button
            class="btn btn-primary"
            @click="addSelectedToPlaylist"
            :disabled="songsToAdd.length === 0"
          >
            Add Selected
          </button>
          <button class="btn btn-small" @click="emit('add-song')">
            + New Song
          </button>
        </div>
      </div>

      <SongFilter
        :songs="availableSongs"
        @update:filtered-songs="songs => filteredAvailableSongs = songs"
        class="mb-4"
      />
      
      <div v-if="availableSongs.length === 0" class="empty">
        <p>All songs are already in this playlist, or no songs exist.</p>
      </div>

      <div v-else-if="filteredAvailableSongs.length === 0" class="empty">
        <p>No songs match your current filters.</p>
      </div>
      
      <div v-else class="song-list available">
        <div
          v-for="song in filteredAvailableSongs"
          :key="song.id"
          class="song-item"
          :class="{ selected: songsToAdd.includes(song.id!) }"
          @click="() => {
            const idx = songsToAdd.indexOf(song.id!);
            if (idx > -1) {
              songsToAdd.splice(idx, 1);
            } else {
              songsToAdd.push(song.id!);
            }
          }"
        >
          <div v-if="song.albumArtUrl" class="song-album-art">
            <img :src="song.albumArtUrl" :alt="song.name" />
          </div>
          <div v-else class="song-album-art-placeholder">
            🎵
          </div>
          <div class="song-info">
            <span class="song-name">{{ song.name }}</span>
            <div class="song-meta">
              <span>
                ⏱️ {{ songsStore.formatDuration(song.durationSeconds) }}
              </span>
              <span
                v-if="song.usesWeights"
                class="weights"
                :class="getWeightClass(song.weightCategory)"
              >
                🏋️ {{ capitalize(song.weightCategory) }}
              </span>
              <span class="classes">
                📚 {{ getClassNames(song) }}
              </span>
              <span
                v-if="song.spotifyId && showSpotifyIndicators"
                class="spotify-link"
                :title="`Spotify ID: ${song.spotifyId}`"
              >
                🎧 Spotify linked
              </span>
              <span class="tags">
                🏷️
                <span v-if="getTags(song.tagIds).length === 0">No tags</span>
                <span
                  v-for="tag in getTags(song.tagIds)"
                    :key="tag.id"
                    class="tag-pill"
                    :style="{ backgroundColor: tag.color }"
                  >
                    {{ tag.name }}
                  </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <transition name="selection-bubble-fade">
      <div
        v-if="selectedTotalSongCount > 0"
        class="selected-songs-bubble"
        role="status"
        aria-live="polite"
      >
        <span class="selected-songs-bubble-count">{{ selectedSongsSummaryLabel }}</span>
        <span class="selected-songs-bubble-divider">•</span>
        <span>⏱️ {{ selectedTotalDuration }}</span>
      </div>
    </transition>

    <Modal :show="showSpotifyUpdateModal" @close="closeSpotifyUpdateModal">
      <div class="spotify-update-modal">
        <h3>{{ spotifySyncModalTitle }}</h3>
        <p>{{ spotifySyncModalDescription }}</p>

        <div class="spotify-update-counts">
          <div class="spotify-update-count-row">
            <span>🎧 Linked songs</span>
            <strong class="count-linked">{{ linkedSongsCount }}</strong>
          </div>
          <div class="spotify-update-count-row">
            <span>⚠️ Not linked</span>
            <strong class="count-unlinked">{{ unlinkedSongsCount }}</strong>
          </div>
        </div>

        <div class="spotify-update-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="closeSpotifyUpdateModal"
            :disabled="isUpdatingSpotifyPlaylist"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-spotify-sync"
            @click="handleUpdateSpotifyPlaylist"
            :disabled="isUpdatingSpotifyPlaylist"
          >
            {{ isUpdatingSpotifyPlaylist ? 'Syncing...' : 'Continue' }}
          </button>
        </div>
      </div>
    </Modal>

    <Modal :show="showSpotifyOverwriteModal" @close="closeSpotifyOverwriteModal">
      <div class="spotify-overwrite-modal">
        <h3>Overwrite local playlist from Spotify?</h3>
        <p>
          This will <strong>replace the songs and order in this local playlist</strong> with the linked Spotify playlist.
        </p>
        <p class="overwrite-warning">
          ⚠️ Any local songs currently in this playlist but not in Spotify will be removed from this playlist.
        </p>
        <p>
          Your song library is not deleted; only this playlist's contents are overwritten.
        </p>

        <div class="spotify-update-counts">
          <div class="spotify-update-count-row">
            <span>Local songs now</span>
            <strong>{{ playlistSongs.length }}</strong>
          </div>
          <div class="spotify-update-count-row">
            <span>Spotify source</span>
            <strong><code>{{ playlist.spotifyPlaylistId }}</code></strong>
          </div>
        </div>

        <div class="spotify-update-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="closeSpotifyOverwriteModal"
            :disabled="isSyncingFromSpotify"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-spotify-pull"
            @click="handleOverwriteLocalWithSpotify"
            :disabled="isSyncingFromSpotify"
          >
            {{ isSyncingFromSpotify ? 'Syncing...' : 'Overwrite Local Playlist' }}
          </button>
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.playlist-detail {
  padding: 0 1rem;
}

/* Header */
.header {
  margin-bottom: 2rem;
  max-width: 1200px;
  margin-left: auto;
  margin-right: auto;
}

.header-content.wide-header {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 2rem;
  min-height: 140px;
}
.header-content.wide-header .stat-item {
  min-width: 0; /* Allow content to shrink */
}

.header-content.wide-header .weight-list-wide {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-back {
  padding: 0.5rem 1rem;
  margin-bottom: 1rem;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
  color: var(--color-text);
}

.btn-back:hover {
  background: var(--color-background-mute);
}

.header-info {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.header-info h2 {
  margin-bottom: 0;
}

.header-info p.description {
  margin-top: 0;
  margin-bottom: 0.25rem;
  color: var(--color-text-light);
}

.header-info .meta {
  display: flex;
  gap: 0.25rem;
  color: var(--color-text-light);
  font-size: 1rem;
  font-weight: bold;
}

.spotify-playlist-id {
  margin: 0.4rem 0 0;
  padding-bottom: 0.5rem;
  color: #1db954;
  font-size: 0.85rem;
}

.spotify-playlist-id code {
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  border: 1px solid #1db954;
  background: rgba(29, 185, 84, 0.14);
  color: #1db954;
}

/* Stats */
.playlist-stats-container {
  max-width: 800px;
  margin: 0 auto 2rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.5rem 1rem;
}
.playlist-stats-container summary {
  cursor: pointer;
  font-weight: 500;
}
.stats-section {
  background: var(--color-background-soft);
  padding: 1rem;
  border-radius: 8px;
  margin-top: 1rem;
}
.stats-section h4 {
  margin: 0 0 1rem;
  color: var(--color-heading);
}
.stats-content {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
}
.stat-item h5 {
  margin-top: 0;
  margin-bottom: 0.1rem;
  color: var(--color-text);
}
.stat-item p,
.stat-item .tag-list {
  margin: 0;
  color: var(--color-text-light);
}
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem; /* Increased gap */
}
.tag-stat {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem;
  background: var(--color-background-mute);
  border-radius: 4px;
}
.tag-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.tag-color-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.tag-count {
  font-weight: 500;
  color: var(--color-text);
}

.weight-list { /* New rule for small screen weight list */
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.weight-stat { /* New rule for weight-stat padding */
  padding: 0.25rem 0.6rem;
  background: var(--color-background-mute);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.weight-stat.weight-light span {
  font-weight: bold;
  color: var(--color-success);
}
.weight-stat.weight-normal span {
  font-weight: bold;
  color: var(--color-warning);
}
.weight-stat.weight-heavy span {
  font-weight: bold;
  color: var(--color-error);
}

.stats-wide {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
}

.stats-wide .tag-list-wide {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem; /* Increased gap */
  max-height: 250px; /* Added max-height */
  overflow-y: auto; /* Added scroll for overflow */
}


/* Sections */
.section {
  margin-bottom: 2rem;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section h3 {
  margin: 0 0 1rem;
  color: var(--color-heading);
  font-size: 1.1rem;
}

.section-header h3 {
  margin-bottom: 0;
}

.button-group {
  display: flex;
  gap: 0.5rem;
}

.empty {
  padding: 1.5rem;
  text-align: center;
  color: var(--color-text-light);
  background: var(--color-background-soft);
  border-radius: 8px;
}

/* Song list */
.song-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.song-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border); /* Added border */
  border-radius: 6px;
  transition: background-color 0.2s;
  color: var(--color-text);
  cursor: pointer;
}

.song-item:hover {
  background: var(--color-background-mute);
}

.song-item.selected {
  background-color: var(--color-primary);
  border: 3px solid var(--color-primary-hover);
}

.song-item.selected .song-name {
  color: var(--color-text-inverted);
  font-weight: 600;
}

.song-item.selected .song-meta {
  color: var(--color-text-inverted);
}

.song-item.selected .song-number {
  color: var(--color-text-inverted);
}

.song-album-art {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  border-radius: 4px;
  overflow: hidden;
}

.song-album-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.song-album-art-placeholder {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  border-radius: 4px;
  background-color: var(--color-background-mute);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
}

.handle {
  cursor: grab;
  font-size: 1.2rem;
  color: var(--color-text-light);
}

.handle:active {
  cursor: grabbing;
}

.song-number {
  width: 24px;
  text-align: center;
  color: var(--color-text-light);
  font-weight: 500;
}

.song-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.song-name {
  font-weight: 500;
  color: var(--color-heading);
}

.song-meta {
  font-size: 0.85rem;
  color: var(--color-text-light);
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
}

.song-meta span {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.spotify-link {
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  border: 1px solid #1db954;
  background: rgba(29, 185, 84, 0.14);
  color: #1db954;
  font-size: 0.75rem;
  font-weight: 600;
}

.song-item.selected .spotify-link,
html.dark .song-list.available .song-item.selected .spotify-link {
  border-color: currentColor;
  background: transparent;
  color: inherit;
}

.song-meta .tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

.tag-pill {
  padding: 0.25rem 0.6rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-inverted);
  display: inline-flex;
  align-items: center;
  text-shadow: 1px 1px 2px rgba(0,0,0,0.2);
}

.weights.weight-light {
  font-weight: bold;
  color: var(--color-success);
}
.weights.weight-normal {
  font-weight: bold;
  color: var(--color-warning);
}
.weights.weight-heavy {
  font-weight: bold;
  color: var(--color-error);
}

/* Actions */
.actions-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding: 0.75rem;
  background-color: var(--color-background-soft);
  border-radius: 8px;
}

.actions-bar .button-group {
  display: flex;
  gap: 0.5rem;
}

.selection-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.selection-controls label {
  font-size: 0.9rem;
  color: var(--color-text);
}

/* Buttons */
.btn {
  padding: 0.5rem 1rem;
  background: var(--color-primary);
  color: var(--color-text-inverted);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.btn:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn:disabled {
  background-color: var(--color-background-mute);
  color: var(--color-text-light);
  cursor: not-allowed;
}

.btn-danger {
  background-color: var(--color-error);
}

.btn-danger:hover:not(:disabled) {
  background-color: var(--color-error); /* already a darker version, so use the same variable */
}

.btn-secondary {
  background-color: var(--color-background-mute);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover {
  background-color: var(--color-border-hover);
}

.btn-spotify-sync {
  background-color: #1db954;
  color: #ffffff;
}

.btn-spotify-sync:hover:not(:disabled) {
  background-color: #18a44a;
}

.btn-spotify-pull {
  background-color: var(--color-warning);
  color: #ffffff;
}

.btn-spotify-pull:hover:not(:disabled) {
  filter: brightness(0.95);
}

.btn-small {
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
}

.btn-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-size: 1rem;
  transition: background-color 0.2s;
}

.btn-add {
  color: var(--color-success);
  font-size: 1.2rem;
  font-weight: bold;
}

.btn-add:hover {
  background: var(--color-background-mute);
}

.btn-remove {
  color: var(--color-error);
}

.btn-remove:hover {
  background: var(--color-background-mute);
}

.selected-songs-bubble {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--color-primary-hover);
  background: var(--color-primary);
  color: var(--color-text-inverted);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.2);
  font-size: 0.9rem;
  font-weight: 600;
  z-index: 1100;
}

.selected-songs-bubble-count {
  white-space: nowrap;
}

.selected-songs-bubble-divider {
  opacity: 0.8;
}

.selection-bubble-fade-enter-active,
.selection-bubble-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.selection-bubble-fade-enter-from,
.selection-bubble-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* Available songs styling */
.song-list.available .song-item {
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
}

.song-list.available .song-item:hover {
  border-color: var(--color-primary);
}

.song-list.available .song-item.selected {
  background-color: var(--color-primary);
  border: 3px solid var(--color-primary-hover);
}

.song-list.available .song-item.selected .song-name {
  color: var(--color-text-inverted);
  font-weight: 600;
}

.song-list.available .song-item.selected .song-meta {
  color: var(--color-text-inverted);
}

.song-list.available .song-item.selected .song-meta span {
  color: var(--color-text-inverted);
}

/* Dark mode override for selected items - more subtle */
html.dark .song-list.available .song-item.selected {
  background-color: rgba(52, 152, 219, 0.3);
  border: 3px solid var(--color-primary);
}

html.dark .song-list.available .song-item.selected .song-name {
  color: var(--color-heading);
  font-weight: 600;
}

html.dark .song-list.available .song-item.selected .song-meta {
  color: var(--color-text);
}

html.dark .song-list.available .song-item.selected .song-meta span {
  color: var(--color-text);
}

.song-list.available .song-info {
  flex: 1;
  min-width: 0;
}

.spotify-sync-action-row {
  display: flex;
  justify-content: flex-start;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin: 0 0 1rem;
}

.spotify-update-modal h3 {
  margin: 0 0 0.75rem;
  color: var(--color-heading);
}

.spotify-update-modal p {
  margin: 0 0 1rem;
  color: var(--color-text-light);
}

.spotify-update-counts {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.75rem;
  margin-bottom: 1rem;
  background: var(--color-background-soft);
}

.spotify-update-count-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.spotify-update-count-row + .spotify-update-count-row {
  margin-top: 0.5rem;
}

.count-linked {
  color: #1db954;
}

.count-unlinked {
  color: var(--color-warning);
}

.spotify-update-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.spotify-overwrite-modal h3 {
  margin: 0 0 0.75rem;
  color: var(--color-heading);
}

.spotify-overwrite-modal p {
  margin: 0 0 1rem;
  color: var(--color-text-light);
}

.overwrite-warning {
  color: var(--color-warning);
}
</style>

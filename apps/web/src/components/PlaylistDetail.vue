<!--
  PlaylistDetail.vue

  Detailed cue-sheet view for a playlist with drag-and-drop track ordering,
  selection summary bar, class/tag/weight breakdown, and Spotify sync.
-->
<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import draggable from 'vuedraggable';
import {
  usePlaylistsStore,
  useSongsStore,
  useClassesStore,
  useTagsStore,
  useNotificationsStore,
  useAuthStore,
  useSpotifyStore,
} from '../stores';
import type { Playlist, Song, Tag, SpotifyTrack } from '@power-playlist/shared';
import SongFilter from './SongFilter.vue';
import Modal from './Modal.vue';
import AppIcon from './AppIcon.vue';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';

const props = defineProps<{
  playlist: Playlist;
}>();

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

const isWideScreen = ref(false);
let mediaQueryList: MediaQueryList | null = null;

const handleResize = (event: MediaQueryListEvent) => {
  isWideScreen.value = event.matches;
};

onMounted(() => {
  mediaQueryList = window.matchMedia('(min-width: 900px)');
  isWideScreen.value = mediaQueryList.matches;
  mediaQueryList.addEventListener('change', handleResize);
});

onUnmounted(() => {
  if (mediaQueryList) {
    mediaQueryList.removeEventListener('change', handleResize);
  }
});

const playlistSongs = computed(() => {
  return playlistsStore.getPlaylistSongs(props.playlist.id!);
});

const linkedSpotifyTrackIds = computed(() =>
  playlistSongs.value
    .map((song) => song.spotifyId)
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
  hasSpotifyPlaylistLink.value ? 'Update Spotify Playlist' : 'Create Spotify Playlist'
);
const spotifySyncModalTitle = computed(() =>
  hasSpotifyPlaylistLink.value ? 'Update Spotify Playlist?' : 'Create Spotify Playlist?'
);
const spotifySyncModalDescription = computed(() =>
  hasSpotifyPlaylistLink.value
    ? "This will modify your Spotify playlist to match this playlist's current order. Only songs linked to Spotify will be kept in Spotify after this update."
    : "This will create a new Spotify playlist from this playlist's current order. Only songs linked to Spotify will be added to Spotify."
);

const playlistStats = computed(() => {
  const songs = playlistSongs.value;
  if (songs.length === 0) {
    return {
      majorityClass: 'N/A',
      tagUsage: [] as { id: number; name: string; color: string; count: number }[],
      weightCounts: {
        light: 0,
        normal: 0,
        heavy: 0,
        none: 0,
      },
    };
  }

  const classCounts: Record<number, number> = {};
  let maxClassCount = 0;
  let majorityClassId: number | null = null;

  songs.forEach((song) => {
    song.classIds.forEach((classId) => {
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

  const tagCounts: Record<number, number> = {};
  songs.forEach((song) => {
    song.tagIds.forEach((tagId) => {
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

  const weightCounts = {
    light: 0,
    normal: 0,
    heavy: 0,
    none: 0,
  };

  songs.forEach((song) => {
    if (song.usesWeights && song.weightCategory) {
      weightCounts[song.weightCategory]++;
    } else {
      weightCounts.none++;
    }
  });

  return {
    majorityClass,
    tagUsage: tagUsage as { id: number; name: string; color: string; count: number }[],
    weightCounts,
  };
});

const draggableSongs = ref<Song[]>([]);
const isDragging = ref(false);

watch(
  playlistSongs,
  (newSongs) => {
    if (!isDragging.value) {
      draggableSongs.value = [...newSongs];
    }
  },
  { immediate: true }
);

async function onDragEnd() {
  if (props.playlist.id) {
    const newSongIds = draggableSongs.value.map((s) => s.id!);
    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
  }
  isDragging.value = false;
}

function onDragStart() {
  isDragging.value = true;
}

async function snapToTop() {
  if (props.playlist.id && selectedSongs.value.length > 0) {
    const currentSongIds = draggableSongs.value.map((s) => s.id!);
    const selectedIds = new Set(selectedSongs.value);
    const snappedSongs = currentSongIds.filter((id) => selectedIds.has(id));
    const remainingSongs = currentSongIds.filter((id) => !selectedIds.has(id));
    const newSongIds = [...snappedSongs, ...remainingSongs];

    await playlistsStore.reorderPlaylistSongs(props.playlist.id, newSongIds);
    selectedSongs.value = [];
  }
}

const selectAll = computed({
  get: () =>
    playlistSongs.value.length > 0 &&
    selectedSongs.value.length === playlistSongs.value.length,
  set: (value) => {
    if (value) {
      selectedSongs.value = playlistSongs.value.map((s) => s.id!);
    } else {
      selectedSongs.value = [];
    }
  },
});

const availableSongs = computed(() => {
  const songIdsInPlaylist = new Set(playlistSongs.value.map((s) => s.id));
  return songsStore.songs.filter(
    (song) => song.id && !songIdsInPlaylist.has(song.id) && !song.deletedAt
  );
});

const filteredAvailableSongs = ref<Song[]>([]);

const totalDuration = computed(() => {
  if (!props.playlist.id) return '0:00';
  return playlistsStore.formatPlaylistDuration(props.playlist.id);
});

function formatTrackNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

function getClassNames(song: Song): string {
  return (
    song.classIds
      .map((id) => classesStore.getClassById(id)?.name)
      .filter(Boolean)
      .join(', ') || 'No classes'
  );
}

function getWeightClass(category: string | undefined) {
  if (!category) return '';
  switch (category) {
    case 'light':
      return 'weight-light';
    case 'normal':
      return 'weight-normal';
    case 'heavy':
      return 'weight-heavy';
    default:
      return '';
  }
}

function getTags(tagIds: number[]): Tag[] {
  if (!tagIds) return [];
  return tagIds
    .map((id) => tagsStore.tags.find((t) => t.id === id))
    .filter(Boolean) as Tag[];
}

function capitalize(str: string | undefined) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const songsToAdd = ref<number[]>([]);

const selectedPlaylistSongs = computed(() => {
  if (selectedSongs.value.length === 0) return [] as Song[];
  const selectedSongIds = new Set(selectedSongs.value);
  return playlistSongs.value.filter((song) => song.id && selectedSongIds.has(song.id));
});

const selectedAddSongs = computed(() => {
  if (songsToAdd.value.length === 0) return [] as Song[];
  return songsToAdd.value
    .map((songId) => songsStore.getSongById(songId))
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
  songsStore.formatDuration(
    selectedPlaylistDurationSeconds.value + selectedAddDurationSeconds.value
  )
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

function togglePlaylistSong(songId: number) {
  const idx = selectedSongs.value.indexOf(songId);
  if (idx > -1) {
    selectedSongs.value.splice(idx, 1);
  } else {
    selectedSongs.value.push(songId);
  }
}

function toggleAddSong(songId: number) {
  const idx = songsToAdd.value.indexOf(songId);
  if (idx > -1) {
    songsToAdd.value.splice(idx, 1);
  } else {
    songsToAdd.value.push(songId);
  }
}

async function addSelectedToPlaylist() {
  if (props.playlist.id && songsToAdd.value.length > 0) {
    await playlistsStore.addSongsToPlaylist(props.playlist.id, songsToAdd.value);
    songsToAdd.value = [];
  }
}

async function removeFromPlaylist(songId: number) {
  if (props.playlist.id) {
    await playlistsStore.removeSongFromPlaylist(props.playlist.id, songId);
  }
}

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
        .filter((song) => song.spotifyId)
        .map((song) => [song.spotifyId as string, song])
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
        : songsStore.songs.find((song) => song.spotifyId === track.id);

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
        .filter((song) => song.spotifyId && song.id)
        .map((song) => [song.spotifyId as string, song.id as number])
    );

    const spotifySongIdsInOrder = spotifyTracks
      .map((track) => currentSongsBySpotifyId.get(track.id))
      .filter((id): id is number => typeof id === 'number');

    if (spotifySongIdsInOrder.length !== spotifyTracks.length) {
      throw new Error(
        'Could not map all Spotify songs into local songs. Local playlist was not changed.'
      );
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
  playlistStats,
});
</script>

<template>
  <div class="page-shell playlist-detail">
    <div class="detail-header">
      <button type="button" class="btn btn-ghost back-link" @click="emit('back')">
        <AppIcon name="arrow-left" :size="16" />
        <span>Back to playlists</span>
      </button>

      <div class="header-layout" :class="{ 'is-wide': isWideScreen }">
        <div class="header-main">
          <h2 class="detail-title">{{ playlist.name }}</h2>
          <p v-if="playlist.description" class="description">
            {{ playlist.description }}
          </p>
          <div class="header-meta tabular">
            <span>
              {{ playlistSongs.length }}
              {{ playlistSongs.length === 1 ? 'song' : 'songs' }}
            </span>
            <span class="meta-duration mono">{{ totalDuration }}</span>
          </div>
          <p
            v-if="playlist.spotifyPlaylistId && showSpotifyIndicators"
            class="spotify-playlist-id"
          >
            <AppIcon name="spotify" :size="14" />
            <span>Spotify ID:</span>
            <code class="mono">{{ playlist.spotifyPlaylistId }}</code>
          </p>
        </div>

        <div v-if="isWideScreen" class="stats-wide">
          <div class="stat-block">
            <h5 class="stat-label">Primary class</h5>
            <p class="stat-value">{{ playlistStats.majorityClass }}</p>
          </div>

          <div class="stat-block">
            <h5 class="stat-label">Weight cues</h5>
            <div class="weight-summary tabular">
              <span
                v-for="(count, category) in playlistStats.weightCounts"
                :key="category"
                class="weight-summary-item"
                :class="getWeightClass(String(category))"
              >
                {{ capitalize(String(category)) }} <strong class="mono">{{ count }}</strong>
              </span>
            </div>
          </div>

          <div class="stat-block stat-block-tags">
            <h5 class="stat-label">Tags used</h5>
            <div v-if="playlistStats.tagUsage.length > 0" class="tag-summary">
              <span
                v-for="tag in playlistStats.tagUsage"
                :key="tag.id"
                class="tag-stat"
              >
                <span class="tag-color-dot" :style="{ backgroundColor: tag.color }"></span>
                <span>{{ tag.name }}</span>
                <span class="tag-count mono">{{ tag.count }}</span>
              </span>
            </div>
            <p v-else class="stat-muted">No tags assigned</p>
          </div>
        </div>
      </div>

      <details v-if="!isWideScreen" class="playlist-stats-container">
        <summary>Playlist breakdown</summary>
        <div class="stats-compact">
          <div class="stat-block">
            <h5 class="stat-label">Primary class</h5>
            <p class="stat-value">{{ playlistStats.majorityClass }}</p>
          </div>
          <div class="stat-block">
            <h5 class="stat-label">Weight cues</h5>
            <div class="weight-summary tabular">
              <span
                v-for="(count, category) in playlistStats.weightCounts"
                :key="category"
                class="weight-summary-item"
                :class="getWeightClass(String(category))"
              >
                {{ capitalize(String(category)) }} <strong class="mono">{{ count }}</strong>
              </span>
            </div>
          </div>
          <div class="stat-block">
            <h5 class="stat-label">Tags used</h5>
            <div v-if="playlistStats.tagUsage.length > 0" class="tag-summary">
              <span
                v-for="tag in playlistStats.tagUsage"
                :key="tag.id"
                class="tag-stat"
              >
                <span class="tag-color-dot" :style="{ backgroundColor: tag.color }"></span>
                <span>{{ tag.name }}</span>
                <span class="tag-count mono">{{ tag.count }}</span>
              </span>
            </div>
            <p v-else class="stat-muted">No tags used in this playlist.</p>
          </div>
        </div>
      </details>

      <div v-if="canManageSpotifyPlaylist" class="spotify-sync-action-row">
        <button
          type="button"
          class="btn btn-spotify btn-spotify-sync"
          @click="openSpotifyUpdateModal"
        >
          <AppIcon :name="hasSpotifyPlaylistLink ? 'refresh' : 'spotify'" :size="15" />
          <span>{{ spotifySyncActionLabel }}</span>
        </button>
        <button
          v-if="canPullFromSpotify"
          type="button"
          class="btn btn-secondary btn-spotify-pull"
          @click="openSpotifyOverwriteModal"
        >
          <AppIcon name="download" :size="15" />
          <span>Sync from Spotify (Overwrite Local)</span>
        </button>
      </div>
    </div>

    <!-- Playlist Tracks -->
    <section class="section">
      <div class="section-header">
        <h3 class="section-title">Track order</h3>
        <div class="actions-inline">
          <label class="select-all-control" for="select-all">
            <input id="select-all" v-model="selectAll" type="checkbox" />
            <span>Select all</span>
          </label>
          <button
            type="button"
            class="btn btn-secondary btn-small"
            :disabled="selectedSongs.length === 0"
            @click="snapToTop"
          >
            Snap to top
          </button>
          <button
            type="button"
            class="btn btn-danger btn-small"
            :disabled="selectedSongs.length === 0"
            @click="removeSelectedFromPlaylist"
          >
            Remove selected
          </button>
        </div>
      </div>

      <div v-if="playlistSongs.length === 0" class="state-message">
        <p>No songs in this playlist yet. Add tracks from your library below.</p>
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
            @click="togglePlaylistSong(song.id!)"
          >
            <div class="handle" title="Drag to reorder" @click.stop>
              <AppIcon name="grip" :size="16" />
            </div>
            <span class="song-number mono">{{ formatTrackNumber(index) }}</span>
            <div v-if="song.albumArtUrl" class="song-album-art">
              <img :src="song.albumArtUrl" :alt="song.name" />
            </div>
            <div v-else class="song-album-art-placeholder">
              <AppIcon name="music" :size="16" />
            </div>
            <div class="song-info">
              <div class="song-title-line">
                <span class="song-name">{{ song.name }}</span>
                <span
                  v-if="song.spotifyId && showSpotifyIndicators"
                  class="spotify-link"
                  :title="`Spotify ID: ${song.spotifyId}`"
                >
                  <AppIcon name="spotify" :size="11" />
                  <span>Spotify</span>
                </span>
              </div>
              <div class="song-meta">
                <span
                  v-if="song.usesWeights"
                  class="meta-item weights"
                  :class="getWeightClass(song.weightCategory)"
                >
                  <AppIcon name="dumbbell" :size="13" />
                  <span>{{ capitalize(song.weightCategory) }}</span>
                </span>
                <span class="meta-item classes">{{ getClassNames(song) }}</span>
                <span
                  v-for="tag in getTags(song.tagIds)"
                  :key="tag.id"
                  class="tag-pill"
                  :style="{ backgroundColor: tag.color }"
                >
                  {{ tag.name }}
                </span>
              </div>
            </div>
            <span class="song-duration mono">
              {{ songsStore.formatDuration(song.durationSeconds) }}
            </span>
            <button
              type="button"
              class="btn-icon btn-remove"
              title="Remove from playlist"
              aria-label="Remove from playlist"
              @click.stop="removeFromPlaylist(song.id!)"
            >
              <AppIcon name="x" :size="16" />
            </button>
          </div>
        </template>
      </draggable>
    </section>

    <!-- Add Songs Section -->
    <section class="section">
      <div class="section-header">
        <h3 class="section-title">Add songs</h3>
        <div class="actions-inline">
          <button
            type="button"
            class="btn btn-primary btn-small"
            :disabled="songsToAdd.length === 0"
            @click="addSelectedToPlaylist"
          >
            Add selected
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-small"
            @click="emit('add-song')"
          >
            <AppIcon name="plus" :size="14" />
            <span>New song</span>
          </button>
        </div>
      </div>

      <SongFilter
        :songs="availableSongs"
        @update:filtered-songs="(songs) => (filteredAvailableSongs = songs)"
      />

      <div v-if="availableSongs.length === 0" class="state-message">
        <p>All songs are already in this playlist, or no songs exist yet.</p>
      </div>

      <div v-else-if="filteredAvailableSongs.length === 0" class="state-message">
        <p>No songs match your current filters.</p>
      </div>

      <div v-else class="song-list available">
        <div
          v-for="song in filteredAvailableSongs"
          :key="song.id"
          class="song-item"
          :class="{ selected: songsToAdd.includes(song.id!) }"
          @click="toggleAddSong(song.id!)"
        >
          <span class="add-indicator" :class="{ checked: songsToAdd.includes(song.id!) }">
            <AppIcon v-if="songsToAdd.includes(song.id!)" name="check" :size="14" />
            <AppIcon v-else name="plus" :size="14" />
          </span>
          <div v-if="song.albumArtUrl" class="song-album-art">
            <img :src="song.albumArtUrl" :alt="song.name" />
          </div>
          <div v-else class="song-album-art-placeholder">
            <AppIcon name="music" :size="16" />
          </div>
          <div class="song-info">
            <div class="song-title-line">
              <span class="song-name">{{ song.name }}</span>
              <span
                v-if="song.spotifyId && showSpotifyIndicators"
                class="spotify-link"
                :title="`Spotify ID: ${song.spotifyId}`"
              >
                <AppIcon name="spotify" :size="11" />
                <span>Spotify</span>
              </span>
            </div>
            <div class="song-meta">
              <span
                v-if="song.usesWeights"
                class="meta-item weights"
                :class="getWeightClass(song.weightCategory)"
              >
                <AppIcon name="dumbbell" :size="13" />
                <span>{{ capitalize(song.weightCategory) }}</span>
              </span>
              <span class="meta-item classes">{{ getClassNames(song) }}</span>
              <span
                v-for="tag in getTags(song.tagIds)"
                :key="tag.id"
                class="tag-pill"
                :style="{ backgroundColor: tag.color }"
              >
                {{ tag.name }}
              </span>
            </div>
          </div>
          <span class="song-duration mono">
            {{ songsStore.formatDuration(song.durationSeconds) }}
          </span>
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
        <span class="selected-songs-bubble-time mono">
          <AppIcon name="clock" :size="14" />
          <span>{{ selectedTotalDuration }}</span>
        </span>
      </div>
    </transition>

    <Modal :show="showSpotifyUpdateModal" @close="closeSpotifyUpdateModal">
      <div class="spotify-update-modal">
        <h3>{{ spotifySyncModalTitle }}</h3>
        <p>{{ spotifySyncModalDescription }}</p>

        <div class="spotify-update-counts">
          <div class="spotify-update-count-row">
            <span>Linked songs</span>
            <strong class="count-linked mono">{{ linkedSongsCount }}</strong>
          </div>
          <div class="spotify-update-count-row">
            <span>Not linked</span>
            <strong class="count-unlinked mono">{{ unlinkedSongsCount }}</strong>
          </div>
        </div>

        <div class="spotify-update-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isUpdatingSpotifyPlaylist"
            @click="closeSpotifyUpdateModal"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-spotify btn-spotify-sync"
            :disabled="isUpdatingSpotifyPlaylist"
            @click="handleUpdateSpotifyPlaylist"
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
          This will <strong>replace the songs and order in this local playlist</strong> with the
          linked Spotify playlist.
        </p>
        <p class="overwrite-warning">
          Any local songs currently in this playlist but not in Spotify will be removed from this
          playlist. Your song library is not deleted.
        </p>

        <div class="spotify-update-counts">
          <div class="spotify-update-count-row">
            <span>Local songs now</span>
            <strong class="mono">{{ playlistSongs.length }}</strong>
          </div>
          <div class="spotify-update-count-row">
            <span>Spotify source</span>
            <strong class="mono">{{ playlist.spotifyPlaylistId }}</strong>
          </div>
        </div>

        <div class="spotify-update-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isSyncingFromSpotify"
            @click="closeSpotifyOverwriteModal"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-warning btn-spotify-pull"
            :disabled="isSyncingFromSpotify"
            @click="handleOverwriteLocalWithSpotify"
          >
            {{ isSyncingFromSpotify ? 'Syncing...' : 'Overwrite Local Playlist' }}
          </button>
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.back-link {
  padding-left: 0.4rem;
  margin-bottom: 0.75rem;
}

.detail-header {
  padding-bottom: 1.25rem;
  margin-bottom: 1.5rem;
  border-bottom: 1px solid var(--color-border);
}

.header-layout.is-wide {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.85fr);
  gap: 2rem;
  align-items: start;
}

.detail-title {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--color-heading);
  letter-spacing: -0.025em;
}

.description {
  margin: 0.35rem 0 0;
  color: var(--color-text-light);
  font-size: 0.9375rem;
}

.header-meta {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  margin-top: 0.6rem;
  font-size: 0.875rem;
  color: var(--color-text-light);
}

.meta-duration {
  color: var(--color-heading);
  font-weight: 600;
}

.spotify-playlist-id {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.6rem 0 0;
  color: var(--color-spotify);
  font-size: 0.8125rem;
}

.spotify-playlist-id code {
  padding: 0.1rem 0.35rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--color-spotify-border);
  background-color: var(--color-spotify-soft);
  color: var(--color-spotify);
}

.stats-wide {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.9rem 1.75rem;
  padding-left: 1.5rem;
  border-left: 1px solid var(--color-border);
}

.stat-block-tags {
  grid-column: 1 / -1;
}

.stat-label {
  margin: 0 0 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.stat-value {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-heading);
}

.stat-muted {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.weight-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.9rem;
  font-size: 0.8125rem;
}

.weight-summary-item {
  color: var(--color-text-light);
}

.weight-summary-item strong {
  color: var(--color-heading);
  margin-left: 0.15rem;
}

.weight-summary-item.weight-light strong {
  color: var(--color-success);
}

.weight-summary-item.weight-normal strong {
  color: var(--color-warning);
}

.weight-summary-item.weight-heavy strong {
  color: var(--color-error);
}

.tag-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.tag-stat {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.18rem 0.5rem;
  border-radius: var(--radius-xs);
  background-color: var(--color-background-subtle);
  border: 1px solid var(--color-border);
  font-size: 0.75rem;
  color: var(--color-text);
}

.tag-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tag-count {
  color: var(--color-text-muted);
  font-weight: 600;
}

/* Compact collapsible stats */
.playlist-stats-container {
  margin-top: 1rem;
  border-top: 1px solid var(--color-border);
  padding-top: 0.65rem;
}

.playlist-stats-container summary {
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-heading);
  padding: 0.25rem 0;
}

.stats-compact {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding-top: 0.75rem;
}

.spotify-sync-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}

/* Sections */
.section {
  margin-bottom: 2.25rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 0.75rem;
}

.section-title {
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-heading);
}

.actions-inline {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.select-all-control {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-right: 0.35rem;
  font-size: 0.8125rem;
  color: var(--color-text-light);
  cursor: pointer;
}

.select-all-control input {
  width: 15px;
  height: 15px;
  accent-color: var(--color-primary);
}

/* Cue-sheet song list */
.song-list {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.song-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.9rem;
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.song-item:last-child {
  border-bottom: none;
}

.song-item:hover {
  background-color: var(--color-background-subtle);
}

.song-item.selected {
  background-color: var(--color-primary-soft);
}

.handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  cursor: grab;
  padding: 0.2rem;
  flex-shrink: 0;
}

.handle:hover {
  color: var(--color-heading);
}

.handle:active {
  cursor: grabbing;
}

.song-number {
  width: 24px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-text-muted);
  text-align: center;
  flex-shrink: 0;
}

.song-item.selected .song-number {
  color: var(--color-primary);
  font-weight: 600;
}

.add-indicator {
  width: 24px;
  height: 24px;
  border-radius: var(--radius-xs);
  border: 1px solid var(--color-border-strong);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.add-indicator.checked {
  background-color: var(--color-primary-solid);
  border-color: var(--color-primary-solid);
  color: #ffffff;
}

.song-album-art {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  overflow: hidden;
}

.song-album-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.song-album-art-placeholder {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  background-color: var(--color-background-mute);
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
}

.song-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.song-title-line {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.song-name {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-heading);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.song-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.65rem;
  font-size: 0.75rem;
  color: var(--color-text-light);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.weights {
  font-weight: 600;
}

.song-duration {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-heading);
  flex-shrink: 0;
  padding-left: 0.5rem;
}

/* Selection floating bar */
.selected-songs-bubble {
  position: fixed;
  right: 1.25rem;
  bottom: calc(var(--footer-height) + 0.75rem);
  display: inline-flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.65rem 1rem;
  border-radius: var(--radius-sm);
  background-color: var(--color-heading);
  color: var(--color-surface);
  box-shadow: var(--shadow-float);
  font-size: 0.875rem;
  font-weight: 600;
  z-index: 100;
}

.selected-songs-bubble-time {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  opacity: 0.9;
}

.selection-bubble-fade-enter-active,
.selection-bubble-fade-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.selection-bubble-fade-enter-from,
.selection-bubble-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* Spotify modals */
.spotify-update-modal h3,
.spotify-overwrite-modal h3 {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
  padding-right: 2rem;
}

.spotify-update-modal p,
.spotify-overwrite-modal p {
  margin: 0 0 0.85rem;
  font-size: 0.875rem;
  color: var(--color-text-light);
  line-height: 1.5;
}

.overwrite-warning {
  color: var(--color-warning);
  font-weight: 500;
}

.spotify-update-counts {
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  padding: 0.75rem 0;
  margin-bottom: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.875rem;
}

.spotify-update-count-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.count-linked {
  color: var(--color-spotify);
}

.count-unlinked {
  color: var(--color-warning);
}

.spotify-update-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

@media (max-width: 768px) {
  .detail-title {
    font-size: 1.4rem;
  }

  .song-item {
    gap: 0.45rem;
    padding: 0.6rem 0.55rem;
  }

  .song-number {
    width: 18px;
    font-size: 0.75rem;
  }

  .song-name {
    white-space: normal;
    line-height: 1.25;
  }

  .song-album-art,
  .song-album-art-placeholder {
    width: 34px;
    height: 34px;
  }

  .btn-remove {
    width: 28px;
    height: 28px;
  }

  .selected-songs-bubble {
    left: 1rem;
    right: 1rem;
    justify-content: space-between;
    bottom: calc(var(--bottom-nav-height) + 38px + 0.75rem + env(safe-area-inset-bottom, 0px));
  }
}
</style>

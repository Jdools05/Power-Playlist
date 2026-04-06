<template>
  <div class="spotify-sandbox">
    <h1>Spotify Sandbox</h1>
    <p class="description">Test all Spotify API features in one place</p>

    <!-- Connection Status -->
    <div class="connection-status" :class="{ connected: isConnected, disconnected: !isConnected }">
      <div class="status-indicator">
        <span class="status-dot"></span>
        <span class="status-text">
          {{ isConnected ? 'Spotify Connected' : 'Spotify Not Connected' }}
        </span>
      </div>
      <button v-if="!isConnected" @click="handleConnect" class="btn btn-primary">
        Connect to Spotify
      </button>
      <button v-else @click="handleDisconnect" class="btn btn-secondary">
        Disconnect
      </button>
    </div>

    <!-- Error Display -->
    <div v-if="error" class="error-message">
      {{ error }}
      <button @click="error = ''" class="btn-close">×</button>
    </div>

    <!-- Only show features if connected -->
    <template v-if="isConnected">
      <!-- Track Search -->
      <section class="feature-section">
        <h2>🔍 Search Tracks</h2>
        <div class="search-box">
          <input
            v-model="searchQuery"
            @keyup.enter="handleSearch"
            type="text"
            placeholder="Search for tracks..."
            class="search-input"
          />
          <button @click="handleSearch" :disabled="!searchQuery || searching" class="btn btn-primary">
            {{ searching ? 'Searching...' : 'Search' }}
          </button>
        </div>

        <div v-if="searchResults.length > 0" class="results">
          <h3>Results ({{ searchTotal }} total)</h3>
          <div class="track-list">
            <div
              v-for="track in searchResults"
              :key="track.id"
              class="track-item"
              @click="selectTrack(track)"
            >
              <img
                v-if="track.images[0]"
                :src="track.images[0].url"
                :alt="track.album"
                class="track-image"
              />
              <div class="track-info">
                <div class="track-name">{{ track.name }}</div>
                <div class="track-artists">{{ track.artists.join(', ') }}</div>
                <div class="track-album">{{ track.album }}</div>
              </div>
              <div class="track-duration">{{ formatDuration(track.durationSeconds) }}</div>
            </div>
          </div>
          <div class="pagination">
            <button
              @click="previousPage"
              :disabled="searchOffset === 0 || searching"
              class="btn btn-secondary"
            >
              Previous
            </button>
            <span class="page-info">
              Page {{ Math.floor(searchOffset / 20) + 1 }}
            </span>
            <button
              @click="nextPage"
              :disabled="searchOffset + 20 >= searchTotal || searching"
              class="btn btn-secondary"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <!-- Selected Track Details -->
      <section v-if="selectedTrack" class="feature-section">
        <h2>🎵 Track Details</h2>
        <div class="track-details">
          <img
            v-if="selectedTrack.images[0]"
            :src="selectedTrack.images[0].url"
            :alt="selectedTrack.album"
            class="track-detail-image"
          />
          <div class="track-detail-info">
            <h3>{{ selectedTrack.name }}</h3>
            <p><strong>Artists:</strong> {{ selectedTrack.artists.join(', ') }}</p>
            <p><strong>Album:</strong> {{ selectedTrack.album }}</p>
            <p><strong>Duration:</strong> {{ formatDuration(selectedTrack.durationSeconds) }}</p>
            <p><strong>Spotify ID:</strong> {{ selectedTrack.id }}</p>
            <a :href="selectedTrack.externalUrl" target="_blank" class="btn btn-primary">
              Open in Spotify
            </a>
            <button @click="loadAudioFeatures(selectedTrack.id)" class="btn btn-secondary">
              {{ loadingFeatures ? 'Loading...' : 'Load Audio Features' }}
            </button>
          </div>
        </div>

        <!-- Audio Features -->
        <div v-if="audioFeatures" class="audio-features">
          <h3>Audio Features</h3>
          <div class="features-grid">
            <div class="feature-item">
              <span class="feature-label">Tempo:</span>
              <span class="feature-value">{{ audioFeatures.tempo.toFixed(1) }} BPM</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Energy:</span>
              <span class="feature-value">{{ (audioFeatures.energy * 100).toFixed(0) }}%</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Danceability:</span>
              <span class="feature-value">{{ (audioFeatures.danceability * 100).toFixed(0) }}%</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Valence:</span>
              <span class="feature-value">{{ (audioFeatures.valence * 100).toFixed(0) }}%</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Loudness:</span>
              <span class="feature-value">{{ audioFeatures.loudness.toFixed(1) }} dB</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Key:</span>
              <span class="feature-value">{{ getKeyName(audioFeatures.key) }}</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Mode:</span>
              <span class="feature-value">{{ audioFeatures.mode === 1 ? 'Major' : 'Minor' }}</span>
            </div>
            <div class="feature-item">
              <span class="feature-label">Time Signature:</span>
              <span class="feature-value">{{ audioFeatures.time_signature }}/4</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Saved Tracks -->
      <section class="feature-section">
        <h2>💚 Saved Tracks (Liked Songs)</h2>
        <button @click="loadSavedTracks" :disabled="loadingSaved" class="btn btn-primary">
          {{ loadingSaved ? 'Loading...' : 'Load Saved Tracks' }}
        </button>

        <div v-if="savedTracks.length > 0" class="results">
          <h3>Your Liked Songs ({{ savedTotal }} total)</h3>
          <div class="track-list">
            <div
              v-for="track in savedTracks"
              :key="track.id"
              class="track-item"
              @click="selectTrack(track)"
            >
              <img
                v-if="track.images[0]"
                :src="track.images[0].url"
                :alt="track.album"
                class="track-image"
              />
              <div class="track-info">
                <div class="track-name">{{ track.name }}</div>
                <div class="track-artists">{{ track.artists.join(', ') }}</div>
                <div class="track-album">{{ track.album }}</div>
              </div>
              <div class="track-duration">{{ formatDuration(track.durationSeconds) }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- User Playlists -->
      <section class="feature-section">
        <h2>📁 Your Playlists</h2>
        <button @click="loadPlaylists" :disabled="loadingPlaylists" class="btn btn-primary">
          {{ loadingPlaylists ? 'Loading...' : 'Load Playlists' }}
        </button>

        <div v-if="playlists.length > 0" class="results">
          <h3>Your Playlists ({{ playlistsTotal }} total)</h3>
          <div class="playlist-list">
            <div
              v-for="playlist in playlists"
              :key="playlist.id"
              class="playlist-item"
              @click="loadPlaylistTracks(playlist.id)"
            >
              <img
                v-if="playlist.images[0]"
                :src="playlist.images[0].url"
                :alt="playlist.name"
                class="playlist-image"
              />
              <div class="playlist-info">
                <div class="playlist-name">{{ playlist.name }}</div>
                <div class="playlist-description">{{ playlist.description || 'No description' }}</div>
                <div class="playlist-tracks">{{ playlist.trackCount }} tracks</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Selected Playlist Tracks -->
        <div v-if="playlistTracks.length > 0" class="results">
          <h3>Playlist Tracks ({{ playlistTracksTotal }} total)</h3>
          <div class="track-list">
            <div
              v-for="track in playlistTracks"
              :key="track.id"
              class="track-item"
              @click="selectTrack(track)"
            >
              <img
                v-if="track.images[0]"
                :src="track.images[0].url"
                :alt="track.album"
                class="track-image"
              />
              <div class="track-info">
                <div class="track-name">{{ track.name }}</div>
                <div class="track-artists">{{ track.artists.join(', ') }}</div>
                <div class="track-album">{{ track.album }}</div>
              </div>
              <div class="track-duration">{{ formatDuration(track.durationSeconds) }}</div>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type {
  SpotifyTrack,
  SpotifyPlaylist,
  SpotifyAudioFeatures,
} from '@power-playlist/shared';
import * as spotifyApi from '../services/spotifyApiClient';
import { SpotifyAuthError } from '../services/spotifyApiClient';

// Connection state
const isConnected = ref(false);
const error = ref('');

// Search state
const searchQuery = ref('');
const searchResults = ref<SpotifyTrack[]>([]);
const searchTotal = ref(0);
const searchOffset = ref(0);
const searching = ref(false);

// Selected track state
const selectedTrack = ref<SpotifyTrack | null>(null);
const audioFeatures = ref<SpotifyAudioFeatures | null>(null);
const loadingFeatures = ref(false);

// Saved tracks state
const savedTracks = ref<SpotifyTrack[]>([]);
const savedTotal = ref(0);
const loadingSaved = ref(false);

// Playlists state
const playlists = ref<SpotifyPlaylist[]>([]);
const playlistsTotal = ref(0);
const loadingPlaylists = ref(false);

// Playlist tracks state
const playlistTracks = ref<SpotifyTrack[]>([]);
const playlistTracksTotal = ref(0);

// Check connection on mount
onMounted(async () => {
  await checkConnection();
});

async function checkConnection() {
  try {
    isConnected.value = await spotifyApi.isSpotifyConnected();
  } catch (err: any) {
    error.value = 'Failed to check Spotify connection status';
    console.error(err);
  }
}

function handleConnect() {
  spotifyApi.connectSpotify();
}

async function handleDisconnect() {
  try {
    await spotifyApi.disconnectSpotify();
    isConnected.value = false;
    // Clear all data
    searchResults.value = [];
    savedTracks.value = [];
    playlists.value = [];
    playlistTracks.value = [];
    selectedTrack.value = null;
    audioFeatures.value = null;
  } catch (err: any) {
    error.value = 'Failed to disconnect Spotify';
    console.error(err);
  }
}

async function handleSearch() {
  if (!searchQuery.value) return;

  searching.value = true;
  error.value = '';

  try {
    const result = await spotifyApi.searchTracks(searchQuery.value, 20, searchOffset.value);
    searchResults.value = result.tracks;
    searchTotal.value = result.total;
  } catch (err: any) {
    if (err instanceof SpotifyAuthError) {
      error.value = err.message;
      isConnected.value = false;
    } else {
      error.value = 'Failed to search tracks';
    }
    console.error(err);
  } finally {
    searching.value = false;
  }
}

async function nextPage() {
  searchOffset.value += 20;
  await handleSearch();
}

async function previousPage() {
  searchOffset.value = Math.max(0, searchOffset.value - 20);
  await handleSearch();
}

function selectTrack(track: SpotifyTrack) {
  selectedTrack.value = track;
  audioFeatures.value = null; // Clear previous audio features
}

async function loadAudioFeatures(trackId: string) {
  loadingFeatures.value = true;
  error.value = '';

  try {
    audioFeatures.value = await spotifyApi.getAudioFeatures(trackId);
  } catch (err: any) {
    if (err instanceof SpotifyAuthError) {
      error.value = err.message;
      isConnected.value = false;
    } else {
      error.value = 'Failed to load audio features';
    }
    console.error(err);
  } finally {
    loadingFeatures.value = false;
  }
}

async function loadSavedTracks() {
  loadingSaved.value = true;
  error.value = '';

  try {
    const result = await spotifyApi.getSavedTracks(20, 0);
    savedTracks.value = result.tracks;
    savedTotal.value = result.total;
  } catch (err: any) {
    if (err instanceof SpotifyAuthError) {
      error.value = err.message;
      isConnected.value = false;
    } else {
      error.value = 'Failed to load saved tracks';
    }
    console.error(err);
  } finally {
    loadingSaved.value = false;
  }
}

async function loadPlaylists() {
  loadingPlaylists.value = true;
  error.value = '';

  try {
    const result = await spotifyApi.getUserPlaylists(50, 0);
    playlists.value = result.playlists;
    playlistsTotal.value = result.total;
  } catch (err: any) {
    if (err instanceof SpotifyAuthError) {
      error.value = err.message;
      isConnected.value = false;
    } else {
      error.value = 'Failed to load playlists';
    }
    console.error(err);
  } finally {
    loadingPlaylists.value = false;
  }
}

async function loadPlaylistTracks(playlistId: string) {
  error.value = '';

  try {
    const result = await spotifyApi.getPlaylistTracks(playlistId, 50, 0);
    playlistTracks.value = result.tracks;
    playlistTracksTotal.value = result.total;
  } catch (err: any) {
    if (err instanceof SpotifyAuthError) {
      error.value = err.message;
      isConnected.value = false;
    } else {
      error.value = 'Failed to load playlist tracks';
    }
    console.error(err);
  }
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getKeyName(key: number): string {
  const keys = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];
  return keys[key] || 'Unknown';
}
</script>

<style scoped>
.spotify-sandbox {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

h1 {
  margin-bottom: 0.5rem;
}

.description {
  color: #666;
  margin-bottom: 2rem;
}

.connection-status {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 2rem;
}

.connection-status.connected {
  background-color: #d4edda;
  border: 1px solid #c3e6cb;
}

.connection-status.disconnected {
  background-color: #f8d7da;
  border: 1px solid #f5c6cb;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: currentColor;
}

.connected .status-dot {
  color: #28a745;
}

.disconnected .status-dot {
  color: #dc3545;
}

.status-text {
  font-weight: 600;
}

.error-message {
  background-color: #f8d7da;
  color: #721c24;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #721c24;
}

.feature-section {
  margin-bottom: 3rem;
  padding: 1.5rem;
  background-color: #f8f9fa;
  border-radius: 8px;
}

.feature-section h2 {
  margin-bottom: 1rem;
}

.search-box {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
}

.search-input {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background-color: #1db954;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #1ed760;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #5a6268;
}

.results {
  margin-top: 1.5rem;
}

.track-list,
.playlist-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 1rem;
}

.track-item,
.playlist-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background-color: white;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.track-item:hover,
.playlist-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
}

.track-image,
.playlist-image {
  width: 60px;
  height: 60px;
  border-radius: 4px;
  object-fit: cover;
}

.track-info,
.playlist-info {
  flex: 1;
}

.track-name,
.playlist-name {
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.track-artists,
.playlist-description {
  color: #666;
  font-size: 0.9rem;
}

.track-album,
.playlist-tracks {
  color: #999;
  font-size: 0.85rem;
}

.track-duration {
  color: #666;
  font-size: 0.9rem;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  margin-top: 1.5rem;
}

.page-info {
  font-weight: 500;
}

.track-details {
  display: flex;
  gap: 2rem;
  padding: 1.5rem;
  background-color: white;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.track-detail-image {
  width: 200px;
  height: 200px;
  border-radius: 8px;
  object-fit: cover;
}

.track-detail-info {
  flex: 1;
}

.track-detail-info h3 {
  margin-bottom: 1rem;
}

.track-detail-info p {
  margin-bottom: 0.5rem;
}

.track-detail-info .btn {
  margin-right: 0.5rem;
  margin-top: 1rem;
}

.audio-features {
  padding: 1.5rem;
  background-color: white;
  border-radius: 8px;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}

.feature-item {
  display: flex;
  justify-content: space-between;
  padding: 0.75rem;
  background-color: #f8f9fa;
  border-radius: 4px;
}

.feature-label {
  font-weight: 500;
}

.feature-value {
  color: #1db954;
  font-weight: 600;
}
</style>

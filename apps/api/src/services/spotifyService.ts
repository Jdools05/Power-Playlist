import axios, { AxiosError } from 'axios';
import { getValidSpotifyToken } from './spotifyTokenService.js';

const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

/**
 * Spotify Service
 * 
 * This service provides a wrapper around the Spotify Web API with automatic token management.
 * All functions automatically refresh expired tokens before making requests.
 * 
 * Key features:
 * - Automatic token refresh via makeSpotifyRequest
 * - Exponential backoff retry for rate limits (429) and server errors (5xx)
 * - User-friendly error handling
 * - Consistent data transformation
 */

export class SpotifyApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number = 500, code: string = 'spotify_api_error') {
    super(message);
    this.name = 'SpotifyApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function extractSpotifyErrorMessage(data: unknown): string {
  if (typeof data === 'string' && data.trim()) {
    return data.trim();
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (obj.error && typeof obj.error === 'object') {
      const nested = (obj.error as Record<string, unknown>).message;
      if (typeof nested === 'string' && nested.trim()) {
        return nested.trim();
      }
    }
    if (typeof obj.error === 'string' && obj.error.trim()) {
      return obj.error.trim();
    }
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message.trim();
    }
  }
  return 'Invalid request';
}

/**
 * Retry Configuration
 */
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY_MS = 1000; // 1 second

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

interface SpotifyImage {
  url: string;
  height: number;
  width: number;
}

interface SpotifyArtist {
  id: string;
  name: string;
}

interface SpotifyAlbum {
  id: string;
  name: string;
  images: SpotifyImage[];
}

interface SpotifyTrackFull {
  id: string;
  name: string;
  artists: SpotifyArtist[];
  album: SpotifyAlbum;
  duration_ms: number;
  preview_url: string | null;
  uri: string;
  external_urls: {
    spotify: string;
  };
}

export interface SpotifyTrack {
  id: string;
  name: string;
  artists: string[];
  album: string;
  durationMs: number;
  durationSeconds: number;
  previewUrl: string | null;
  spotifyUri: string;
  externalUrl: string;
  images: SpotifyImage[];
}

export interface SpotifySearchResult {
  tracks: SpotifyTrack[];
  total: number;
  limit: number;
  offset: number;
}

interface SpotifySearchResponse {
  tracks: {
    items: SpotifyTrackFull[];
    total: number;
    limit: number;
    offset: number;
  };
}

function transformTrack(track: SpotifyTrackFull): SpotifyTrack {
  return {
    id: track.id,
    name: track.name,
    artists: track.artists.map(a => a.name),
    album: track.album.name,
    durationMs: track.duration_ms,
    durationSeconds: Math.round(track.duration_ms / 1000),
    previewUrl: track.preview_url,
    spotifyUri: track.uri,
    externalUrl: track.external_urls.spotify,
    images: track.album.images,
  };
}

/**
 * Makes an authenticated request to the Spotify API with automatic token refresh and retry logic.
 * 
 * This is the core function that ensures tokens are always valid and handles transient failures. It:
 * 1. Calls getValidSpotifyToken() which refreshes if needed
 * 2. Makes the API request with the valid token
 * 3. Retries on 429 (rate limit) and 5xx (server errors) with exponential backoff
 * 4. Respects Retry-After header from Spotify
 * 5. Handles common Spotify API errors gracefully
 * 
 * All Spotify API calls should go through this function to benefit from
 * automatic token refresh and retry logic.
 * 
 * @param userId - Power Playlist user ID
 * @param endpoint - Spotify API endpoint (e.g., '/search', '/tracks/123')
 * @param params - Query parameters for the request
 * @param attempt - Current retry attempt (internal use)
 * @returns Response data from Spotify API
 */
async function makeSpotifyRequest<T>(
  userId: string,
  endpoint: string,
  params?: Record<string, any>,
  attempt: number = 0
): Promise<T> {
  // This call automatically refreshes token if expired
  const accessToken = await getValidSpotifyToken(userId);

  try {
    const response = await axios.get<T>(`${SPOTIFY_API_BASE}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
      params,
    });

    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError;
    const status = axiosError.response?.status;
    
    console.error('Spotify API Error:', {
      endpoint,
      status,
      attempt,
      data: axiosError.response?.data,
    });

    // Handle rate limiting with retry
    if (status === 429 && attempt < MAX_RETRIES) {
      // Check for Retry-After header (in seconds)
      const retryAfter = axiosError.response?.headers?.['retry-after'];
      const delayMs = retryAfter 
        ? parseInt(retryAfter) * 1000 
        : INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt); // Exponential backoff
      
      console.log(`Rate limited. Retrying after ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
      return makeSpotifyRequest<T>(userId, endpoint, params, attempt + 1);
    }

    // Handle server errors with retry
    if (status && status >= 500 && status < 600 && attempt < MAX_RETRIES) {
      const delayMs = INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt); // Exponential backoff
      console.log(`Server error ${status}. Retrying after ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
      return makeSpotifyRequest<T>(userId, endpoint, params, attempt + 1);
    }

    // Provide user-friendly error messages for non-retryable errors
    if (status === 401) {
      throw new SpotifyApiError('Spotify authentication failed. Please reconnect your account.', 401, 'spotify_unauthorized');
    } else if (status === 403) {
      throw new SpotifyApiError('Access to this Spotify resource is forbidden.', 403, 'spotify_forbidden');
    } else if (status === 404) {
      throw new SpotifyApiError('Spotify resource not found.', 404, 'spotify_not_found');
    } else if (status === 429) {
      // Max retries exceeded
      throw new SpotifyApiError('Spotify rate limit exceeded. Please try again later.', 429, 'spotify_rate_limited');
    } else if (status && status >= 500 && status < 600) {
      // Max retries exceeded for server errors
      throw new SpotifyApiError('Spotify service is temporarily unavailable. Please try again later.', 502, 'spotify_unavailable');
    } else if (status && status >= 400 && status < 500) {
      // Other client errors
      const detail = extractSpotifyErrorMessage(axiosError.response?.data);
      throw new SpotifyApiError(`Spotify request failed: ${detail}`, status, 'spotify_bad_request');
    }

    // Generic error
    throw new SpotifyApiError('Spotify API request failed. Please try again.', 502, 'spotify_request_failed');
  }
}

async function makeSpotifyWriteRequest<T>(
  userId: string,
  endpoint: string,
  method: 'PUT' | 'POST',
  data: Record<string, unknown>,
  attempt: number = 0
): Promise<T> {
  const accessToken = await getValidSpotifyToken(userId);

  try {
    const response = await axios.request<T>({
      method,
      url: `${SPOTIFY_API_BASE}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
      data,
    });

    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError;
    const status = axiosError.response?.status;

    console.error('Spotify API Write Error:', {
      endpoint,
      method,
      status,
      attempt,
      data: axiosError.response?.data,
    });

    if (status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = axiosError.response?.headers?.['retry-after'];
      const delayMs = retryAfter
        ? parseInt(retryAfter) * 1000
        : INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt);

      console.log(`Write rate limited. Retrying after ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
      return makeSpotifyWriteRequest<T>(userId, endpoint, method, data, attempt + 1);
    }

    if (status && status >= 500 && status < 600 && attempt < MAX_RETRIES) {
      const delayMs = INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt);
      console.log(`Write server error ${status}. Retrying after ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
      return makeSpotifyWriteRequest<T>(userId, endpoint, method, data, attempt + 1);
    }

    if (status === 401) {
      throw new SpotifyApiError('Spotify authentication failed. Please reconnect your account.', 401, 'spotify_unauthorized');
    } else if (status === 403) {
      throw new SpotifyApiError('Access to modify this Spotify playlist is forbidden.', 403, 'spotify_forbidden');
    } else if (status === 404) {
      throw new SpotifyApiError('Spotify playlist not found.', 404, 'spotify_not_found');
    } else if (status === 429) {
      throw new SpotifyApiError('Spotify rate limit exceeded. Please try again later.', 429, 'spotify_rate_limited');
    } else if (status && status >= 500 && status < 600) {
      throw new SpotifyApiError('Spotify service is temporarily unavailable. Please try again later.', 502, 'spotify_unavailable');
    } else if (status && status >= 400 && status < 500) {
      const detail = extractSpotifyErrorMessage(axiosError.response?.data);
      throw new SpotifyApiError(`Spotify request failed: ${detail}`, status, 'spotify_bad_request');
    }

    throw new SpotifyApiError('Spotify API request failed. Please try again.', 502, 'spotify_request_failed');
  }
}

/**
 * Searches for tracks on Spotify matching the given query.
 * 
 * Note: Spotify's search endpoint has a maximum limit of 10 results per page.
 * Returns normalized track data with pagination support.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param query - Search query string
 * @param limit - Number of results to return (max 10)
 * @param offset - Offset for pagination
 * @returns Normalized search results with tracks and pagination info
 */
export async function searchTracks(
  userId: string,
  query: string,
  limit: number = 10,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const response = await makeSpotifyRequest<SpotifySearchResponse>(
    userId,
    '/search',
    {
      q: query,
      type: 'track',
      limit: Math.min(limit, 10), // Spotify search max limit is 10
      offset,
    }
  );

  return {
    tracks: response.tracks.items.map(transformTrack),
    total: response.tracks.total,
    limit: response.tracks.limit,
    offset: response.tracks.offset,
  };
}

/**
 * Gets details for a single track by Spotify track ID.
 * 
 * Returns normalized track data.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param trackId - Spotify track ID
 * @returns Normalized track data
 */
export async function getTrack(userId: string, trackId: string): Promise<SpotifyTrack> {
  const track = await makeSpotifyRequest<SpotifyTrackFull>(
    userId,
    `/tracks/${trackId}`
  );

  return transformTrack(track);
}

/**
 * Gets audio features for a track (tempo, key, energy, etc.).
 * 
 * Returns raw Spotify audio features data.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param trackId - Spotify track ID
 * @returns Spotify audio features object
 */
export async function getAudioFeatures(userId: string, trackId: string) {
  return makeSpotifyRequest(userId, `/audio-features/${trackId}`);
}

interface SpotifyUserProfile {
  id: string;
  display_name: string;
  email: string;
  images: SpotifyImage[];
}

export async function getUserProfile(accessToken: string): Promise<SpotifyUserProfile> {
  const response = await axios.get<SpotifyUserProfile>(
    `${SPOTIFY_API_BASE}/me`,
    {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}

interface SpotifySavedTracksResponse {
  items: Array<{
    track: SpotifyTrackFull;
    added_at: string;
  }>;
  total: number;
  limit: number;
  offset: number;
}

/**
 * Gets user's saved (liked) tracks from Spotify library.
 * 
 * Returns normalized track data with pagination support.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param limit - Number of results to return (max 50)
 * @param offset - Offset for pagination
 * @returns Normalized search results with tracks and pagination info
 */
export async function getSavedTracks(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const response = await makeSpotifyRequest<SpotifySavedTracksResponse>(
    userId,
    '/me/tracks',
    {
      limit: Math.min(limit, 50),
      offset,
    }
  );

  return {
    tracks: response.items.map(item => transformTrack(item.track)),
    total: response.total,
    limit: response.limit,
    offset: response.offset,
  };
}

export interface SpotifyPlaylist {
  id: string;
  name: string;
  description: string | null;
  trackCount: number;
  images: SpotifyImage[];
  spotifyUri: string;
  externalUrl: string;
}

interface SpotifyPlaylistFull {
  id: string;
  name: string;
  description: string | null;
  items?: {
    total: number;
  };
  tracks?: {
    total: number;
  };
  images: SpotifyImage[];
  uri: string;
  external_urls: {
    spotify: string;
  };
}

interface SpotifyPlaylistsResponse {
  items: SpotifyPlaylistFull[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Gets user's Spotify playlists.
 * 
 * Returns normalized playlist data with pagination support.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param limit - Number of results to return (max 50)
 * @param offset - Offset for pagination
 * @returns Normalized playlist data with pagination info
 */
export async function getUserPlaylists(
  userId: string,
  limit: number = 20,
  offset: number = 0
) {
  const response = await makeSpotifyRequest<SpotifyPlaylistsResponse>(
    userId,
    '/me/playlists',
    {
      limit: Math.min(limit, 50),
      offset,
    }
  );

  return {
    playlists: response.items.map(playlist => ({
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      // Spotify now returns playlist item count under `items.total`.
      // Keep `tracks.total` fallback for compatibility.
      trackCount: playlist.items?.total ?? playlist.tracks?.total ?? 0,
      images: playlist.images || [],
      spotifyUri: playlist.uri,
      externalUrl: playlist.external_urls.spotify,
    })),
    total: response.total,
    limit: response.limit,
    offset: response.offset,
  };
}

interface SpotifyPlaylistTracksResponse {
  items: Array<{
    // Current field from Spotify docs
    item?: SpotifyTrackFull | null;
    // Backward-compatible field (deprecated by Spotify)
    track?: SpotifyTrackFull | null;
    added_at: string | null;
  }>;
  total: number;
  limit: number;
  offset: number;
}

interface SpotifyPlaylistWriteResponse {
  snapshot_id: string;
}

interface SpotifyCreatedPlaylistResponse {
  id: string;
}

/**
 * Gets tracks from a specific Spotify playlist.
 * 
 * Returns normalized track data with pagination support.
 * Automatically retries on rate limits and server errors.
 * 
 * @param userId - Power Playlist user ID
 * @param playlistId - Spotify playlist ID
 * @param limit - Number of results to return (max 50)
 * @param offset - Offset for pagination
 * @returns Normalized search results with tracks and pagination info
 */
export async function getPlaylistTracks(
  userId: string,
  playlistId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const response = await makeSpotifyRequest<SpotifyPlaylistTracksResponse>(
    userId,
    `/playlists/${playlistId}/items`,
    {
      limit: Math.min(limit, 50),
      offset,
      additional_types: 'track',
    }
  );

  return {
    tracks: response.items
      .map(item => item.item ?? item.track)
      .filter(
        (track): track is SpotifyTrackFull =>
          !!track &&
          typeof track === 'object' &&
          'id' in track &&
          'artists' in track &&
          'album' in track &&
          'duration_ms' in track
      )
      .map(transformTrack),
    total: response.total,
    limit: response.limit,
    offset: response.offset,
  };
}

/**
 * Replaces a Spotify playlist's items so it exactly matches the provided song order.
 * Only linked Spotify tracks should be provided.
 *
 * @param userId - Power Playlist user ID
 * @param playlistId - Spotify playlist ID
 * @param spotifyTrackIdsInOrder - Ordered Spotify track IDs
 */
export async function replacePlaylistItems(
  userId: string,
  playlistId: string,
  spotifyTrackIdsInOrder: string[]
): Promise<{ snapshotId: string }> {
  const uris = spotifyTrackIdsInOrder.map(id =>
    id.startsWith('spotify:track:') ? id : `spotify:track:${id}`
  );

  const chunks: string[][] = [];
  for (let i = 0; i < uris.length; i += 100) {
    chunks.push(uris.slice(i, i + 100));
  }

  const firstChunk = chunks[0] ?? [];
  const replaceResponse = await makeSpotifyWriteRequest<SpotifyPlaylistWriteResponse>(
    userId,
    `/playlists/${playlistId}/items`,
    'PUT',
    { uris: firstChunk }
  );

  let snapshotId = replaceResponse.snapshot_id;

  for (let i = 1; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (!chunk) continue;

    const appendResponse = await makeSpotifyWriteRequest<SpotifyPlaylistWriteResponse>(
      userId,
      `/playlists/${playlistId}/items`,
      'POST',
      { uris: chunk }
    );

    snapshotId = appendResponse.snapshot_id;
  }

  return { snapshotId };
}

/**
 * Creates a Spotify playlist for the current user.
 *
 * @param userId - Power Playlist user ID
 * @param name - Spotify playlist name
 * @param description - Optional playlist description
 */
export async function createPlaylist(
  userId: string,
  name: string,
  description?: string
): Promise<{ playlistId: string }> {
  const createdPlaylist = await makeSpotifyWriteRequest<SpotifyCreatedPlaylistResponse>(
    userId,
    '/me/playlists',
    'POST',
    {
      name,
      description: description ?? '',
      public: false,
      collaborative: false,
    }
  );

  return { playlistId: createdPlaylist.id };
}

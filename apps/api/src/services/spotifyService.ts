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
 * - User-friendly error handling
 * - Consistent data transformation
 */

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
 * Makes an authenticated request to the Spotify API with automatic token refresh.
 * 
 * This is the core function that ensures tokens are always valid. It:
 * 1. Calls getValidSpotifyToken() which refreshes if needed
 * 2. Makes the API request with the valid token
 * 3. Handles common Spotify API errors gracefully
 * 
 * All Spotify API calls should go through this function to benefit from
 * automatic token refresh.
 * 
 * @param userId - Power Playlist user ID
 * @param endpoint - Spotify API endpoint (e.g., '/search', '/tracks/123')
 * @param params - Query parameters for the request
 * @returns Response data from Spotify API
 */
async function makeSpotifyRequest<T>(
  userId: string,
  endpoint: string,
  params?: Record<string, any>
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
    console.error('Spotify API Error:', {
      endpoint,
      status: axiosError.response?.status,
      data: axiosError.response?.data,
    });

    // Provide user-friendly error messages
    if (axiosError.response?.status === 401) {
      throw new Error('Spotify authentication failed. Please reconnect your account.');
    } else if (axiosError.response?.status === 429) {
      throw new Error('Spotify rate limit exceeded. Please try again later.');
    } else if (axiosError.response?.status === 404) {
      throw new Error('Spotify resource not found.');
    } else if (axiosError.response?.status === 403) {
      throw new Error('Access to this Spotify resource is forbidden.');
    }

    throw new Error('Spotify API request failed');
  }
}

export async function searchTracks(
  userId: string,
  query: string,
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const response = await makeSpotifyRequest<SpotifySearchResponse>(
    userId,
    '/search',
    {
      q: query,
      type: 'track',
      limit: Math.min(limit, 50),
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

export async function getTrack(userId: string, trackId: string): Promise<SpotifyTrack> {
  const track = await makeSpotifyRequest<SpotifyTrackFull>(
    userId,
    `/tracks/${trackId}`
  );

  return transformTrack(track);
}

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
  tracks: {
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
      trackCount: playlist.tracks.total,
      images: playlist.images,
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
    track: SpotifyTrackFull;
    added_at: string;
  }>;
  total: number;
  limit: number;
  offset: number;
}

export async function getPlaylistTracks(
  userId: string,
  playlistId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const response = await makeSpotifyRequest<SpotifyPlaylistTracksResponse>(
    userId,
    `/playlists/${playlistId}/tracks`,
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

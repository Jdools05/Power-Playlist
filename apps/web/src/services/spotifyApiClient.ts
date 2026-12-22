/**
 * Spotify API Client
 * 
 * Frontend client for interacting with Spotify-related backend endpoints.
 * Handles authentication, search, track details, playlists, and saved tracks.
 * Automatically triggers reconnect flow on 401 errors.
 */

import { API_BASE_URL } from '../config';
import type {
  SpotifyTrack,
  SpotifySearchResult,
  SpotifyPlaylistsResult,
  SpotifyAudioFeatures,
} from '@power-playlist/shared';

export class SpotifyAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpotifyAuthError';
  }
}

/**
 * Check if user has Spotify connected by checking session
 */
export async function isSpotifyConnected(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/me`, {
      credentials: 'include',
    });
    
    if (response.ok) {
      const data = await response.json();
      return data.spotifyConnected === true;
    }
    return false;
  } catch (error) {
    console.error('Error checking Spotify connection status:', error);
    return false;
  }
}

/**
 * Initiate Spotify OAuth login flow
 */
export function connectSpotify(): void {
  window.location.href = `${API_BASE_URL}/auth/spotify`;
}

/**
 * Disconnect Spotify account
 */
export async function disconnectSpotify(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/spotify/disconnect`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Failed to disconnect Spotify');
  }
}

/**
 * Handle API errors, particularly 401 Unauthorized, 403 Forbidden, and 429 Rate Limit
 */
async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const data = await response.json();
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error.trim();
    }
    if (data && typeof data.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
  } catch {
    // Non-JSON or empty error body
  }
  return null;
}

async function handleApiError(response: Response): Promise<void> {
  if (response.ok) {
    return;
  }

  const serverMessage = await readErrorMessage(response);

  if (response.status === 401) {
    throw new SpotifyAuthError(
      serverMessage || 'Spotify authentication required. Please reconnect your account in Settings.'
    );
  }

  if (response.status === 403) {
    throw new Error(serverMessage || 'Access to this Spotify resource is forbidden.');
  }

  if (response.status === 404) {
    throw new Error(serverMessage || 'The requested Spotify resource could not be found.');
  }

  if (response.status === 429) {
    throw new Error(serverMessage || 'Spotify is rate limiting requests right now. Please try again shortly.');
  }

  if (response.status >= 500) {
    throw new Error(serverMessage || 'Spotify is temporarily unavailable. Please try again later.');
  }

  throw new Error(serverMessage || 'Could not complete the Spotify request. Please try again.');
}

/**
 * Search for tracks on Spotify
 * 
 * Note: Spotify's search endpoint has a maximum limit of 10 results per page.
 * 
 * @param query - Search query string
 * @param limit - Number of results to return (max 10, default: 10)
 * @param offset - Pagination offset (default: 0)
 * @returns Search results with tracks and pagination info
 */
export async function searchTracks(
  query: string,
  limit: number = 10,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const params = new URLSearchParams({
    q: query,
    limit: Math.min(limit, 10).toString(), // Spotify search max is 10
    offset: offset.toString(),
  });

  const response = await fetch(
    `${API_BASE_URL}/spotify/search/tracks?${params}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Get details for a specific track
 * 
 * @param trackId - Spotify track ID
 * @returns Track details
 */
export async function getTrack(trackId: string): Promise<SpotifyTrack> {
  const response = await fetch(
    `${API_BASE_URL}/spotify/tracks/${trackId}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Get audio features for a track (tempo, energy, danceability, etc.)
 * 
 * @param trackId - Spotify track ID
 * @returns Audio features data
 */
export async function getAudioFeatures(trackId: string): Promise<SpotifyAudioFeatures> {
  const response = await fetch(
    `${API_BASE_URL}/spotify/audio-features/${trackId}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Get user's saved tracks (liked songs)
 * 
 * @param limit - Number of results to return (default: 20)
 * @param offset - Pagination offset (default: 0)
 * @returns Search results with tracks and pagination info
 */
export async function getSavedTracks(
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });

  const response = await fetch(
    `${API_BASE_URL}/spotify/me/tracks?${params}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Get user's Spotify playlists
 * 
 * @param limit - Number of results to return (default: 20)
 * @param offset - Pagination offset (default: 0)
 * @returns Playlists with pagination info
 */
export async function getUserPlaylists(
  limit: number = 20,
  offset: number = 0
): Promise<SpotifyPlaylistsResult> {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });

  const response = await fetch(
    `${API_BASE_URL}/spotify/me/playlists?${params}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Get tracks from a specific Spotify playlist
 * 
 * @param playlistId - Spotify playlist ID
 * @param limit - Number of results to return (default: 20)
 * @param offset - Pagination offset (default: 0)
 * @returns Search results with tracks and pagination info
 */
export async function getPlaylistTracks(
  playlistId: string,
  limit: number = 20,
  offset: number = 0
): Promise<SpotifySearchResult> {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });

  const response = await fetch(
    `${API_BASE_URL}/spotify/playlists/${playlistId}/tracks?${params}`,
    {
      credentials: 'include',
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * Replace an existing Spotify playlist's items to match the provided order.
 *
 * Note: This overwrites Spotify playlist items and keeps only linked tracks.
 *
 * @param playlistId - Spotify playlist ID
 * @param trackIds - Ordered Spotify track IDs
 */
export async function updatePlaylistItems(
  playlistId: string,
  trackIds: string[]
): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/spotify/playlists/${playlistId}/items`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ trackIds }),
    }
  );

  await handleApiError(response);
}

/**
 * Create a new Spotify playlist and optionally seed it with ordered linked tracks.
 *
 * @param name - Playlist name
 * @param description - Optional playlist description
 * @param trackIds - Ordered Spotify track IDs to keep
 */
export async function createPlaylist(
  name: string,
  description: string | undefined,
  trackIds: string[]
): Promise<{ playlistId: string }> {
  const response = await fetch(
    `${API_BASE_URL}/spotify/playlists`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ name, description, trackIds }),
    }
  );

  await handleApiError(response);
  return response.json();
}

/**
 * TypeScript interfaces for the Power Playlist app.
 * These types define the shape of data stored in Dexie.js (IndexedDB)
 * and used throughout the application.
 */

/**
 * Represents an exercise/dance class type (e.g., "Zumba", "HIIT").
 * Classes can be associated with songs to categorize them.
 */
export interface ExerciseClass {
  id?: number;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  userId?: string;
}

/**
 * Represents a tag for categorizing songs.
 * Tags are user-defined labels that can be applied to multiple songs.
 */
export interface Tag {
  id?: number;
  name: string;
  color?: string; // Optional hex color for visual distinction
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  userId?: string;
}

export type WeightCategory = 'light' | 'normal' | 'heavy';

/**
 * Represents a song in the library.
 * Songs can be added to playlists and have multiple choreographies.
 */
export interface Song {
  id?: number;
  name: string;
  durationSeconds: number; // Duration in seconds
  spotifyId?: string; // Optional Spotify track ID for integration
  albumArtUrl?: string; // Optional album cover image URL from Spotify
  classIds: number[]; // Associated exercise class IDs
  tagIds: number[]; // Associated tag IDs
  usesWeights?: boolean;
  weightCategory?: WeightCategory;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  userId?: string;
}

/**
 * Represents a playlist containing multiple songs.
 * Playlists are the main organizational unit for exercise routines.
 */
export interface Playlist {
  id?: number;
  name: string;
  description?: string;
  spotifyPlaylistId?: string; // Spotify playlist ID when imported from Spotify
  songIds: number[]; // Ordered list of song IDs in this playlist
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  userId?: string;
}

/**
 * Input type for creating a new playlist (without auto-generated fields).
 */
export type CreatePlaylistInput = Omit<Playlist, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

/**
 * Input type for creating a new song (without auto-generated fields).
 */
export type CreateSongInput = Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

/**
 * Input type for creating a new exercise class (without auto-generated fields).
 */
export type CreateExerciseClassInput = Omit<ExerciseClass, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

/**
 * Input type for creating a new tag (without auto-generated fields).
 */
export type CreateTagInput = Omit<Tag, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

/**
 * Represents a user of the application.
 */
export interface User {
  id: string; // From OAuth provider
  name: string;
  email: string;
  avatarUrl?: string;
  darkMode?: boolean; // User's dark mode preference
  spotifyConnected?: boolean; // Indicates if Spotify is linked
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input type for creating a new user (without auto-generated fields).
 */
export type CreateUserInput = Omit<User, 'createdAt' | 'updatedAt'>;

/**
 * Represents a Spotify image (album artwork, etc.)
 */
export interface SpotifyImage {
  url: string;
  width: number;
  height: number;
}

/**
 * Represents a Spotify track with all relevant metadata
 */
export interface SpotifyTrack {
  id: string;
  name: string;
  artists: string[];
  album: string;
  durationMs: number;
  durationSeconds: number; // Computed for compatibility with Song model
  previewUrl: string | null;
  spotifyUri: string;
  externalUrl: string;
  images: SpotifyImage[];
}

/**
 * Response from Spotify track search
 */
export interface SpotifySearchResult {
  tracks: SpotifyTrack[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Represents a Spotify playlist
 */
export interface SpotifyPlaylist {
  id: string;
  name: string;
  description: string | null;
  trackCount: number;
  images: SpotifyImage[];
  spotifyUri: string;
  externalUrl: string;
}

/**
 * Response from Spotify playlist listing
 */
export interface SpotifyPlaylistsResult {
  playlists: SpotifyPlaylist[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Spotify audio features for a track
 */
export interface SpotifyAudioFeatures {
  id: string;
  tempo: number; // BPM
  energy: number; // 0.0 to 1.0
  danceability: number; // 0.0 to 1.0
  valence: number; // 0.0 to 1.0 (musical positiveness)
  loudness: number; // dB
  acousticness: number; // 0.0 to 1.0
  instrumentalness: number; // 0.0 to 1.0
  liveness: number; // 0.0 to 1.0
  speechiness: number; // 0.0 to 1.0
  key: number; // 0-11 (C, C#, D, etc.)
  mode: number; // 0 = minor, 1 = major
  time_signature: number;
  duration_ms: number;
}

/**
 * Represents a key-value pair for application settings.
*/
export interface Setting {
  key: string;
  value: any;
}

/**
 * Represents a queued local edit that hasn't been synced to the server yet.
 */
export interface SyncPatch<T = any> {
  entity: 'playlist';
  entityId: number;
  patch: Partial<T>;
  updatedAt: Date;
}

/**
 * Response from the API when updating an entity.
 */
export interface UpdateResponse<T> {
  success: boolean;
  data?: T;
  conflict?: {
    serverVersion: T;
    clientVersion: T;
  };
}

/**
 * Input for updating a playlist with timestamp-based conflict detection.
 */
export interface UpdatePlaylistInput {
  id: number;
  patch: Partial<Omit<Playlist, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'userId'>>;
  updatedAt: Date;
}

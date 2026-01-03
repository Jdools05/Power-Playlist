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
  userId?: string;
}

/**
 * Represents a choreography for a song.
 * Each song can have multiple choreographies, allowing different routines
 * for the same music.
 */
export interface Choreography {
  id?: number;
  songId: number;
  name: string;
  usesWeights: boolean; // Whether this choreography requires weights
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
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
  spotifyId?: string; // Optional Spotify track ID for future integration
  classIds: number[]; // Associated exercise class IDs
  tagIds: number[]; // Associated tag IDs
  usesWeights?: boolean;
  weightCategory?: WeightCategory;
  createdAt: Date;
  updatedAt: Date;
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
  songIds: number[]; // Ordered list of song IDs in this playlist
  createdAt: Date;
  updatedAt: Date;
  userId?: string;
}

/**
 * Input type for creating a new playlist (without auto-generated fields).
 */
export type CreatePlaylistInput = Omit<Playlist, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Input type for creating a new song (without auto-generated fields).
 */
export type CreateSongInput = Omit<Song, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Input type for creating a new choreography (without auto-generated fields).
 */
export type CreateChoreographyInput = Omit<Choreography, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Input type for creating a new exercise class (without auto-generated fields).
 */
export type CreateExerciseClassInput = Omit<ExerciseClass, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Input type for creating a new tag (without auto-generated fields).
 */
export type CreateTagInput = Omit<Tag, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Represents a user of the application.
 */
export interface User {
  id: string; // From OAuth provider
  name: string;
  email: string;
  avatarUrl?: string;
  darkMode?: boolean; // User's dark mode preference
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input type for creating a new user (without auto-generated fields).
 */
export type CreateUserInput = Omit<User, 'createdAt' | 'updatedAt'>;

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
  patch: Partial<Omit<Playlist, 'id' | 'createdAt' | 'updatedAt' | 'userId'>>;
  updatedAt: Date;
}

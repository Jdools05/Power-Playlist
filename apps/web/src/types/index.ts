/**
 * TypeScript interfaces for the Power Playlist app.
 * These types define the shape of data stored in Dexie.js (IndexedDB)
 * and used throughout the application.
 * 
 * NOTE: Core domain types are now imported from the shared package
 * to maintain consistency between frontend and backend.
 */

export type {
  ExerciseClass,
  Choreography,
  Tag,
  Song,
  Playlist,
  CreatePlaylistInput,
  CreateSongInput,
  CreateChoreographyInput,
  CreateExerciseClassInput,
  CreateTagInput,
  Setting,
  SyncPatch,
  UpdateResponse,
  UpdatePlaylistInput
} from '@power-playlist/shared';


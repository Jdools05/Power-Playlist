/**
 * Dexie.js database setup for Power Playlist.
 * 
 * This module configures IndexedDB storage for offline-first functionality.
 * All data is persisted locally and synced with Pinia stores on app startup.
 * 
 * Schema versioning: Increment the version number when making schema changes.
 * Dexie handles migrations automatically.
 */

import Dexie, { type Table } from 'dexie';
import type { Playlist, Song, Choreography, ExerciseClass, Tag, Setting } from '../types';

/**
 * PowerPlaylistDB extends Dexie to provide typed table access.
 * Each table corresponds to a data entity in the application.
 */
export class PowerPlaylistDB extends Dexie {
  // Typed table declarations for TypeScript support
  playlists!: Table<Playlist, number>;
  songs!: Table<Song, number>;
  choreographies!: Table<Choreography, number>;
  exerciseClasses!: Table<ExerciseClass, number>;
  tags!: Table<Tag, number>;
  settings!: Table<Setting, string>;

  constructor() {
    super('PowerPlaylistDB');
    
    /**
     * Database schema definition (version 1).
     * 
     * Index syntax:
     * - '++id' = auto-incrementing primary key
     * - 'field' = indexed field for queries
     * - '*field' = multi-entry index (for arrays)
     * 
     * Note: Only indexed fields need to be listed here.
     * Non-indexed fields are still stored but not queryable by index.
     */
    this.version(1).stores({
      // Playlists: indexed by id and name for quick lookups
      playlists: '++id, name, createdAt, updatedAt',
      
      // Songs: indexed by id, name, and classIds (multi-entry for array queries)
      songs: '++id, name, spotifyId, *classIds, createdAt, updatedAt',
      
      // Choreographies: indexed by id and songId for filtering by song
      choreographies: '++id, songId, name, usesWeights, createdAt, updatedAt',
      
      // Exercise Classes: indexed by id and name
      exerciseClasses: '++id, name, createdAt, updatedAt',
    });

    /**
     * Database schema version 2 - Added tags and tagIds to songs.
     */
    this.version(2).stores({
      playlists: '++id, name, createdAt, updatedAt',
      songs: '++id, name, spotifyId, *classIds, *tagIds, createdAt, updatedAt',
      choreographies: '++id, songId, name, usesWeights, createdAt, updatedAt',
      exerciseClasses: '++id, name, createdAt, updatedAt',
      tags: '++id, name, createdAt, updatedAt',
    }).upgrade(tx => {
      // Migrate existing songs to have tagIds array
      return tx.table('songs').toCollection().modify(song => {
        if (!song.tagIds) {
          song.tagIds = [];
        }
      });
    });

    /**
     * Database schema version 3 - Added settings table.
     */
    this.version(3).stores({
      settings: '&key'
    });
  }
}

// Singleton database instance for use throughout the app
export const db = new PowerPlaylistDB();

/**
 * Initialize the database with seed data if empty.
 * Called on app startup to ensure default classes exist.
 */
export async function initializeDatabase(): Promise<void> {
  const classCount = await db.exerciseClasses.count();
  
  if (classCount === 0) {
    // Seed default exercise classes
    const now = new Date();
    await db.exerciseClasses.bulkAdd([
      { name: 'Zumba', description: 'Latin-inspired dance fitness', createdAt: now, updatedAt: now },
      { name: 'HIIT', description: 'High-Intensity Interval Training', createdAt: now, updatedAt: now },
      { name: 'Yoga', description: 'Mind-body practice with poses', createdAt: now, updatedAt: now },
      { name: 'Strength', description: 'Weight and resistance training', createdAt: now, updatedAt: now },
      { name: 'Cardio', description: 'Cardiovascular endurance exercises', createdAt: now, updatedAt: now },
    ]);
  }
}

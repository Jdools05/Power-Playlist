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
import type { Playlist, Song, ExerciseClass, Tag, Setting, SyncPatch } from '../types';

/**
 * PowerPlaylistDB extends Dexie to provide typed table access.
 * Each table corresponds to a data entity in the application.
 */
export class PowerPlaylistDB extends Dexie {
  // Typed table declarations for TypeScript support
  playlists!: Table<Playlist, number>;
  songs!: Table<Song, number>;
  exerciseClasses!: Table<ExerciseClass, number>;
  tags!: Table<Tag, number>;
  settings!: Table<Setting, string>;
  syncPatches!: Table<SyncPatch & { id?: number }, number>;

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
      
      // Exercise Classes: indexed by id and name
      exerciseClasses: '++id, name, createdAt, updatedAt',
    });

    /**
     * Database schema version 2 - Added tags and tagIds to songs.
     */
    this.version(2).stores({
      playlists: '++id, name, createdAt, updatedAt',
      songs: '++id, name, spotifyId, *classIds, *tagIds, createdAt, updatedAt',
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

    /**
     * Database schema version 4 - Added syncPatches table for offline sync.
     */
    this.version(4).stores({
      syncPatches: '++id, entity, entityId, updatedAt'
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
  const tagCount = await db.tags.count();
  const now = new Date();
  
  if (classCount === 0) {
    // Seed default exercise classes
    await db.exerciseClasses.bulkAdd([
      { name: 'Dance2Fit', description: 'Dance fitness routines', createdAt: now, updatedAt: now },
      { name: 'PiYo', description: 'Pilates and Yoga fusion', createdAt: now, updatedAt: now },
    ]);
  }

  if (tagCount === 0) {
    // Seed default tags
    await db.tags.bulkAdd([
      { name: 'Warmup', color: '#3498db', createdAt: now, updatedAt: now },
      { name: 'Cooldown', color: '#9b59b6', createdAt: now, updatedAt: now },
      { name: 'Arms', color: '#e74c3c', createdAt: now, updatedAt: now },
      { name: 'Legs', color: '#f39c12', createdAt: now, updatedAt: now },
    ]);
  }

  if (import.meta.env.DEV) {
    await seedDevMockData(now);
  }
}

async function seedDevMockData(now: Date): Promise<void> {
  const [songCount, playlistCount] = await Promise.all([
    db.songs.count(),
    db.playlists.count(),
  ]);

  if (songCount > 0 || playlistCount > 0) {
    return;
  }

  const [classes, tags] = await Promise.all([
    db.exerciseClasses.toArray(),
    db.tags.toArray(),
  ]);

  const danceId = classes.find((c) => c.name === 'Dance2Fit')?.id ?? classes[0]?.id;
  const piyoId = classes.find((c) => c.name === 'PiYo')?.id ?? classes[1]?.id ?? danceId;

  const warmupId = tags.find((t) => t.name === 'Warmup')?.id;
  const cooldownId = tags.find((t) => t.name === 'Cooldown')?.id;
  const armsId = tags.find((t) => t.name === 'Arms')?.id;
  const legsId = tags.find((t) => t.name === 'Legs')?.id;

  const compactIds = (ids: Array<number | undefined>) =>
    ids.filter((id): id is number => typeof id === 'number');

  const songSeedData: Array<Omit<Song, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      name: 'Blinding Lights',
      durationSeconds: 200,
      classIds: compactIds([danceId]),
      tagIds: compactIds([warmupId]),
      usesWeights: false,
    },
    {
      name: 'Levitating',
      durationSeconds: 203,
      classIds: compactIds([danceId]),
      tagIds: compactIds([legsId]),
      usesWeights: false,
    },
    {
      name: 'Physical',
      durationSeconds: 194,
      classIds: compactIds([danceId]),
      tagIds: compactIds([armsId]),
      usesWeights: true,
      weightCategory: 'normal',
    },
    {
      name: 'Run the World (Girls)',
      durationSeconds: 236,
      classIds: compactIds([danceId]),
      tagIds: compactIds([legsId]),
      usesWeights: true,
      weightCategory: 'heavy',
    },
    {
      name: 'Uptown Funk',
      durationSeconds: 270,
      classIds: compactIds([danceId]),
      tagIds: compactIds([armsId, legsId]),
      usesWeights: true,
      weightCategory: 'normal',
    },
    {
      name: 'Can\'t Hold Us',
      durationSeconds: 258,
      classIds: compactIds([danceId]),
      tagIds: compactIds([legsId]),
      usesWeights: true,
      weightCategory: 'heavy',
    },
    {
      name: 'Shake It Off',
      durationSeconds: 219,
      classIds: compactIds([danceId]),
      tagIds: compactIds([warmupId]),
      usesWeights: false,
    },
    {
      name: 'Stronger',
      durationSeconds: 218,
      classIds: compactIds([piyoId]),
      tagIds: compactIds([armsId]),
      usesWeights: true,
      weightCategory: 'light',
    },
    {
      name: 'Rise Up',
      durationSeconds: 253,
      classIds: compactIds([piyoId]),
      tagIds: compactIds([cooldownId]),
      usesWeights: false,
    },
    {
      name: 'Breathe Me',
      durationSeconds: 274,
      classIds: compactIds([piyoId]),
      tagIds: compactIds([cooldownId]),
      usesWeights: false,
    },
    {
      name: 'Titanium',
      durationSeconds: 245,
      classIds: compactIds([danceId, piyoId]),
      tagIds: compactIds([armsId]),
      usesWeights: true,
      weightCategory: 'normal',
    },
    {
      name: 'Don\'t Start Now',
      durationSeconds: 183,
      classIds: compactIds([danceId]),
      tagIds: compactIds([legsId]),
      usesWeights: false,
    },
    {
      name: 'Dog Days Are Over',
      durationSeconds: 252,
      classIds: compactIds([piyoId]),
      tagIds: compactIds([warmupId]),
      usesWeights: false,
    },
    {
      name: 'Electric Feel',
      durationSeconds: 229,
      classIds: compactIds([piyoId]),
      tagIds: compactIds([legsId]),
      usesWeights: true,
      weightCategory: 'light',
    },
  ];

  const songIds = await db.songs.bulkAdd(
    songSeedData.map((song) => ({
      ...song,
      createdAt: now,
      updatedAt: now,
    })),
    { allKeys: true }
  );

  const pickSongs = (...indices: number[]) =>
    compactIds(indices.map((index) => songIds[index]));

  const dayMs = 86_400_000;
  await db.playlists.bulkAdd([
    {
      name: 'Tuesday Night Dance2Fit',
      description: 'High-energy cardio flow building into upper-body weights and a slow stretch.',
      songIds: pickSongs(0, 1, 2, 3, 4, 9),
      createdAt: now,
      updatedAt: now,
    },
    {
      name: 'Morning PiYo Core & Balance',
      description: 'Low-impact strength sequence with light dumbbells and long cooldown tracks.',
      songIds: pickSongs(12, 7, 13, 8, 9),
      createdAt: new Date(now.getTime() - dayMs),
      updatedAt: new Date(now.getTime() - dayMs),
    },
    {
      name: 'Saturday Strength & Cardio',
      description: 'Heavy leg blocks mixed with fast transitions for peak intensity.',
      songIds: pickSongs(6, 11, 5, 10, 3, 8),
      createdAt: new Date(now.getTime() - dayMs * 3),
      updatedAt: new Date(now.getTime() - dayMs * 3),
    },
  ]);
}

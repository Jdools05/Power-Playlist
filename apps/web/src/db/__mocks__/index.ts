// apps/web/src/db/__mocks__/index.ts
import { Dexie } from 'dexie';

class MockDexie extends Dexie {
  playlists: Dexie.Table<any, number>;
  songs: Dexie.Table<any, number>;
  classes: Dexie.Table<any, number>;

  constructor() {
    super('MockPowerPlaylistDb');
    this.version(1).stores({
      playlists: '++id, name, createdAt, updatedAt',
      songs: '++id, name, artist, album, durationSeconds, classIds',
      classes: '++id, name',
    });

    // Initialize tables with in-memory arrays
    this.playlists = this.table('playlists');
    this.songs = this.table('songs');
    this.classes = this.table('classes');

    // Override the table methods to use in-memory storage
    // @ts-ignore
    this.playlists.add = async (item: any) => {
      const id = (await this.playlists.toArray()).length > 0 ? Math.max(...(await this.playlists.toArray()).map(p => p.id)) + 1 : 1;
      (item as any).id = id;
      (this.playlists as any)._data.push(item);
      return id;
    };
    // @ts-ignore
    this.playlists.update = async (id: number, changes: any) => {
      const index = (await this.playlists.toArray()).findIndex((item: any) => item.id === id);
      if (index !== -1) {
        (this.playlists as any)._data[index] = { ...(this.playlists as any)._data[index], ...changes };
        return 1;
      }
      return 0;
    };
    // @ts-ignore
    this.playlists.delete = async (id: number) => {
      const initialLength = (await this.playlists.toArray()).length;
      (this.playlists as any)._data = (await this.playlists.toArray()).filter((item: any) => item.id !== id);
      return initialLength - (this.playlists as any)._data.length;
    };
    // @ts-ignore
    this.playlists.toArray = async () => (this.playlists as any)._data;

    // Initialize _data for in-memory tables
    (this.playlists as any)._data = [];
    (this.songs as any)._data = [];
    (this.classes as any)._data = [];
  }
}

export const db = new MockDexie();

// Add a reset function for tests
export function resetMockDb() {
  (db.playlists as any)._data = [];
  (db.songs as any)._data = [];
  (db.classes as any)._data = [];
}

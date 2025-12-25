
import type { Song, Playlist, ExerciseClass, Tag, Choreography } from '@power-playlist/shared';

interface Db {
  songs: Song[];
  playlists: Playlist[];
  classes: ExerciseClass[];
  tags: Tag[];
  choreographies: Choreography[];
}

export const db: Db = {
  songs: [],
  playlists: [],
  classes: [],
  tags: [],
  choreographies: [],
};

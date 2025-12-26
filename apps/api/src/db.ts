
import type { Song, Playlist, ExerciseClass, Tag, Choreography, User } from '@power-playlist/shared';

interface Db {
  songs: Song[];
  playlists: Playlist[];
  classes: ExerciseClass[];
  tags: Tag[];
  choreographies: Choreography[];
  users: User[];
}

export const db: Db = {
  songs: [],
  playlists: [],
  classes: [],
  tags: [],
  choreographies: [],
  users: [],
};

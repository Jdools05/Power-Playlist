/**
 * Application-wide constants and limits.
 * 
 * These limits prevent excessive data storage and ensure
 * reasonable resource usage per user.
 */

// Storage limits to prevent abuse
export const LIMITS = {
  MAX_SONGS: 1000,
  MAX_PLAYLISTS: 500,
  MAX_TAGS: 100,
  MAX_EXERCISE_CLASSES: 100,
  MAX_CHOREOGRAPHIES_PER_SONG: 100,
  MAX_SONGS_PER_PLAYLIST: 1000,
} as const;

// User-friendly error messages
export const LIMIT_MESSAGES = {
  SONGS: `You've reached the maximum limit of ${LIMITS.MAX_SONGS} songs. Please delete some songs before adding more.`,
  PLAYLISTS: `You've reached the maximum limit of ${LIMITS.MAX_PLAYLISTS} playlists. Please delete some playlists before adding more.`,
  TAGS: `You've reached the maximum limit of ${LIMITS.MAX_TAGS} tags. Please delete some tags before adding more.`,
  EXERCISE_CLASSES: `You've reached the maximum limit of ${LIMITS.MAX_EXERCISE_CLASSES} exercise classes. Please delete some classes before adding more.`,
  CHOREOGRAPHIES: `You've reached the maximum limit of ${LIMITS.MAX_CHOREOGRAPHIES_PER_SONG} choreographies per song.`,
  PLAYLIST_SONGS: `You've reached the maximum limit of ${LIMITS.MAX_SONGS_PER_PLAYLIST} songs per playlist.`,
} as const;

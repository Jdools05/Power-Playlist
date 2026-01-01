import {
  User as PrismaUser,
  Playlist as PrismaPlaylist,
  Song as PrismaSong,
  ExerciseClass as PrismaExerciseClass,
  Tag as PrismaTag,
  Choreography as PrismaChoreography,
  WeightCategory as PrismaWeightCategory,
} from '@prisma/client';
import {
  User,
  Playlist,
  Song,
  ExerciseClass,
  Tag,
  Choreography,
  WeightCategory,
} from '@power-playlist/shared';

export const toSharedUser = (user: PrismaUser): User => ({
  ...user,
  darkMode: user.darkMode ?? undefined,
  avatarUrl: user.avatarUrl ?? undefined,
});

export const toSharedPlaylist = (
  playlist: PrismaPlaylist & { songs: PrismaSong[] }
): Playlist => ({
  ...playlist,
  description: playlist.description ?? undefined,
  songIds: playlist.songs.map((s) => s.id),
});

export const toSharedSong = (
  song: PrismaSong & { classes: PrismaExerciseClass[]; tags: PrismaTag[] }
): Song => ({
  ...song,
  classIds: song.classes.map((c) => c.id),
  tagIds: song.tags.map((t) => t.id),
  spotifyId: song.spotifyId ?? undefined,
  usesWeights: song.usesWeights ?? undefined,
  weightCategory: song.weightCategory as WeightCategory,
});

export const toSharedClass = (
  exerciseClass: PrismaExerciseClass
): ExerciseClass => ({
  ...exerciseClass,
  description: exerciseClass.description ?? undefined,
});

export const toSharedTag = (tag: PrismaTag): Tag => ({
  ...tag,
  color: tag.color ?? undefined,
});

export const toSharedChoreography = (
  choreography: PrismaChoreography
): Choreography => ({
  ...choreography,
  notes: choreography.notes ?? undefined,
});

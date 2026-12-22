import {
  User as PrismaUser,
  Playlist as PrismaPlaylist,
  Song as PrismaSong,
  ExerciseClass as PrismaExerciseClass,
  Tag as PrismaTag,
  WeightCategory as PrismaWeightCategory,
} from '@prisma/client';
import {
  User,
  Playlist,
  Song,
  ExerciseClass,
  Tag,
  WeightCategory,
} from '@power-playlist/shared';

export const toSharedUser = (user: PrismaUser): User => ({
  id: user.id,
  name: user.name,
  email: user.email,
  avatarUrl: user.avatarUrl ?? undefined,
  darkMode: user.darkMode ?? undefined,
  spotifyConnected: !!user.spotifyUserId,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const toSharedPlaylist = (
  playlist: PrismaPlaylist & { songs?: PrismaSong[] }
): Playlist => {
  const activeSongIds = playlist.songs
    ? (() => {
        const activeIds = new Set(
          playlist.songs
            .filter((song: PrismaSong) => !song.deletedAt)
            .map((song: PrismaSong) => song.id)
        );
        return playlist.songIds.filter((id: number) => activeIds.has(id));
      })()
    : playlist.songIds;
  
  return {
    ...playlist,
    description: playlist.description ?? undefined,
    spotifyPlaylistId: playlist.spotifyPlaylistId ?? undefined,
    deletedAt: playlist.deletedAt ?? undefined,
    songIds: activeSongIds,
  };
};

export const toSharedSong = (
  song: PrismaSong & { classes: PrismaExerciseClass[]; tags: PrismaTag[] }
): Song => ({
  ...song,
  classIds: song.classes.map((c: PrismaExerciseClass) => c.id),
  tagIds: song.tags.map((t: PrismaTag) => t.id),
  spotifyId: song.spotifyId ?? undefined,
  albumArtUrl: song.albumArtUrl ?? undefined,
  usesWeights: song.usesWeights ?? undefined,
  weightCategory: song.weightCategory as WeightCategory,
  deletedAt: song.deletedAt ?? undefined,
});

export const toSharedClass = (
  exerciseClass: PrismaExerciseClass
): ExerciseClass => ({
  ...exerciseClass,
  description: exerciseClass.description ?? undefined,
  deletedAt: exerciseClass.deletedAt ?? undefined,
});

export const toSharedTag = (tag: PrismaTag): Tag => ({
  ...tag,
  color: tag.color ?? undefined,
  deletedAt: tag.deletedAt ?? undefined,
});

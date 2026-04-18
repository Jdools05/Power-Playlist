import { FastifyInstance } from 'fastify';
import type { CreatePlaylistInput, UpdatePlaylistInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedPlaylist } from '../adapters.js';

async function getOrderedValidSongIds(songIds: number[], userId: string): Promise<number[]> {
  if (songIds.length === 0) {
    return [];
  }

  const existingSongs = await prisma.song.findMany({
    where: { id: { in: songIds }, userId, deletedAt: null },
    select: { id: true },
  });

  const existingSongIds = new Set(existingSongs.map((song: { id: number }) => song.id));
  return songIds.filter((id) => existingSongIds.has(id));
}

export function registerPlaylistRoutes(fastify: FastifyInstance, options: any, done: () => void) {
  // CRUD endpoints for Playlists
  fastify.get('/playlists', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlists = await prisma.playlist.findMany({
        where: { userId: request.session.user.id, deletedAt: null },
        include: {
          songs: {
            where: { deletedAt: null }
          }
        }
    });
    return playlists.map(toSharedPlaylist);
  });
  fastify.get<{ Params: { id: string } }>('/playlists/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlist = await prisma.playlist.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id, deletedAt: null },
        include: {
          songs: {
            where: { deletedAt: null }
          }
        }
    });
    if (!playlist) {
      return reply.status(404).send({ message: 'Playlist not found' });
    }
    return toSharedPlaylist(playlist);
  });
  fastify.post<{ Body: CreatePlaylistInput }>('/playlists', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const { songIds, ...rest } = req.body;
    const validSongIds = songIds
      ? await getOrderedValidSongIds(songIds, req.session.user.id)
      : [];
    const newPlaylist = await prisma.playlist.create({
        data: {
            ...rest,
            songIds: validSongIds,
            userId: req.session.user.id,
            songs: validSongIds.length > 0 ? {
                connect: validSongIds.map((id: number) => ({ id }))
            } : undefined
        },
        include: {
          songs: {
            where: { deletedAt: null }
          }
        }
    });
    return toSharedPlaylist(newPlaylist);
  });

  fastify.patch<{ Body: UpdatePlaylistInput }>('/playlists/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }

    const playlistId = parseInt(req.body.id.toString());
    const { patch, updatedAt: clientUpdatedAt } = req.body;

    const currentPlaylist = await prisma.playlist.findFirst({
      where: { id: playlistId, userId: req.session.user.id, deletedAt: null },
    });

    if (!currentPlaylist) {
      return reply.status(404).send({ message: 'Playlist not found' });
    }

    const clientTime = new Date(clientUpdatedAt);
    const serverTime = new Date(currentPlaylist.updatedAt);

    const isAdditiveSongChange = patch.songIds !== undefined && 
      Array.isArray(patch.songIds) &&
      patch.songIds.length > currentPlaylist.songIds.length &&
      currentPlaylist.songIds.every((id: number) => patch.songIds!.includes(id));

    if (clientTime < serverTime && !isAdditiveSongChange) {
      return reply.status(409).send({
        success: false,
        conflict: {
          serverVersion: toSharedPlaylist(currentPlaylist),
          clientVersion: {
            ...toSharedPlaylist(currentPlaylist),
            ...patch,
            updatedAt: clientTime
          }
        }
      });
    }

    const { songIds, ...otherUpdates } = patch;
    
    let validSongIds = songIds;
    if (songIds !== undefined && songIds.length > 0) {
      validSongIds = await getOrderedValidSongIds(songIds, req.session.user.id);
    } else if (songIds !== undefined) {
      validSongIds = [];
    }
    
    const updatedPlaylist = await prisma.playlist.update({
      where: { id: playlistId },
      data: {
        ...otherUpdates,
        updatedAt: new Date(),
        ...(songIds !== undefined && validSongIds !== undefined && {
          songIds: validSongIds,
          songs: {
            set: validSongIds.map(id => ({ id }))
          }
        })
      },
      include: {
        songs: {
          where: { deletedAt: null }
        }
      }
    });

    return reply.status(200).send({
      success: true,
      data: toSharedPlaylist(updatedPlaylist)
    });
  });

  fastify.delete<{ Params: { id: string } }>('/playlists/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }

    const playlistId = parseInt(req.params.id);
    const playlist = await prisma.playlist.findFirst({
      where: { id: playlistId, userId: req.session.user.id, deletedAt: null }
    });

    if (!playlist) {
      return reply.status(404).send({ message: 'Playlist not found' });
    }

    await prisma.playlist.update({
      where: { id: playlistId },
      data: { deletedAt: new Date() }
    });
    return reply.status(200).send({ success: true });
  });

    done();
}

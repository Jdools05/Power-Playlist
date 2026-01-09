import { FastifyInstance } from 'fastify';
import type { CreatePlaylistInput, UpdatePlaylistInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedPlaylist } from '../adapters.js';

export function registerPlaylistRoutes(fastify: FastifyInstance, options: any, done: () => void) {
  // CRUD endpoints for Playlists
  fastify.get('/playlists', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlists = await prisma.playlist.findMany({
        where: { userId: request.session.user.id, deletedAt: null },
        include: { songs: true }
    });
    return playlists.map(toSharedPlaylist);
  });
  fastify.get<{ Params: { id: string } }>('/playlists/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlist = await prisma.playlist.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id, deletedAt: null },
        include: { songs: true }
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
    const newPlaylist = await prisma.playlist.create({
        data: {
            ...rest,
            userId: req.session.user.id,
            songs: {
                connect: songIds.map(id => ({ id }))
            }
        },
        include: { songs: true }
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
      include: { songs: true }
    });

    if (!currentPlaylist) {
      return reply.status(404).send({ message: 'Playlist not found' });
    }

    const clientTime = new Date(clientUpdatedAt);
    const serverTime = new Date(currentPlaylist.updatedAt);

    const isAdditiveSongChange = patch.songIds !== undefined && 
      Array.isArray(patch.songIds) &&
      patch.songIds.length > currentPlaylist.songs.length &&
      currentPlaylist.songs.every(s => patch.songIds!.includes(s.id));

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
    const updatedPlaylist = await prisma.playlist.update({
      where: { id: playlistId },
      data: {
        ...otherUpdates,
        updatedAt: new Date(),
        ...(songIds !== undefined && {
          songs: {
            set: songIds.map(id => ({ id }))
          }
        })
      },
      include: { songs: true }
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

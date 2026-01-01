import { FastifyInstance } from 'fastify';
import type { CreatePlaylistInput } from '@power-playlist/shared';
import { prisma } from '../db';
import { toSharedPlaylist } from '../adapters';

export function registerPlaylistRoutes(fastify: FastifyInstance) {
  // CRUD endpoints for Playlists
  fastify.get('/api/v1/playlists', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlists = await prisma.playlist.findMany({
        where: { userId: request.session.user.id },
        include: { songs: true }
    });
    return playlists.map(toSharedPlaylist);
  });
  fastify.get<{ Params: { id: string } }>('/api/v1/playlists/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const playlist = await prisma.playlist.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id },
        include: { songs: true }
    });
    if (!playlist) {
      return reply.status(404).send({ message: 'Playlist not found' });
    }
    return toSharedPlaylist(playlist);
  });
  fastify.post<{ Body: CreatePlaylistInput }>('/api/v1/playlists', async (req, reply) => {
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
}

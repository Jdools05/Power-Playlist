import { FastifyInstance } from 'fastify';
import type { CreateSongInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedSong } from '../adapters.js';

export function registerSongRoutes(fastify: FastifyInstance, options: any, done: () => void) {
  // CRUD endpoints for Songs
  fastify.get('/songs', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const songs = await prisma.song.findMany({
        where: { userId: request.session.user.id, deletedAt: null },
        include: { classes: true, tags: true }
    });
    return songs.map(toSharedSong);
  });
  fastify.get<{ Params: { id: string } }>('/songs/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const song = await prisma.song.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id, deletedAt: null },
        include: { classes: true, tags: true }
    });
    if (!song) {
      return reply.status(404).send({ message: 'Song not found' });
    }
    return toSharedSong(song);
  });
  fastify.post<{ Body: CreateSongInput }>('/songs', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const { classIds, tagIds, ...rest } = req.body;
    const newSong = await prisma.song.create({
        data: {
            ...rest,
            userId: req.session.user.id,
            classes: {
                connect: classIds.map(id => ({ id }))
            },
            tags: {
                connect: tagIds.map(id => ({ id }))
            }
        },
        include: { classes: true, tags: true }
    });
    return toSharedSong(newSong);
  });

  fastify.delete<{ Params: { id: string } }>('/songs/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const songId = parseInt(req.params.id);
    const song = await prisma.song.findFirst({
      where: { id: songId, userId: req.session.user.id, deletedAt: null }
    });
    if (!song) {
      return reply.status(404).send({ message: 'Song not found' });
    }
    await prisma.song.update({
      where: { id: songId },
      data: { deletedAt: new Date() }
    });
    return reply.status(200).send({ success: true });
  });

    done();
}

import { FastifyInstance } from 'fastify';
import type { CreateTagInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedTag } from '../adapters.js';

export function registerTagRoutes(fastify: FastifyInstance) {
  // CRUD endpoints for Tags
  fastify.get('/api/v1/tags', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const tags = await prisma.tag.findMany({
        where: { userId: request.session.user.id }
    });
    return tags.map(toSharedTag);
  });
  fastify.get<{ Params: { id: string } }>('/api/v1/tags/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const tag = await prisma.tag.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id }
    });
    if (!tag) {
      return reply.status(404).send({ message: 'Tag not found' });
    }
    return toSharedTag(tag);
  });
  fastify.post<{ Body: CreateTagInput }>('/api/v1/tags', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const newTag = await prisma.tag.create({
        data: {
            ...req.body,
            userId: req.session.user.id
        }
    });
    return toSharedTag(newTag);
  });
}

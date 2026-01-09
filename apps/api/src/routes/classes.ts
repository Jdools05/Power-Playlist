import { FastifyInstance } from 'fastify';
import type { CreateExerciseClassInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedClass } from '../adapters.js';

export function registerClassRoutes(fastify: FastifyInstance, options: any, done: () => void) {
  // CRUD endpoints for Classes
  fastify.get('/classes', async (request, reply) => {
    if (!request.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const classes = await prisma.exerciseClass.findMany({
        where: { userId: request.session.user.id, deletedAt: null }
    });
    return classes.map(toSharedClass);
  });
  fastify.get<{ Params: { id: string } }>('/classes/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const classItem = await prisma.exerciseClass.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id, deletedAt: null }
    });
    if (!classItem) {
      return reply.status(404).send({ message: 'Class not found' });
    }
    return toSharedClass(classItem);
  });
  fastify.post<{ Body: CreateExerciseClassInput }>('/classes', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const newClass = await prisma.exerciseClass.create({
        data: {
            ...req.body,
            userId: req.session.user.id
        }
    });
    return toSharedClass(newClass);
  });

  fastify.delete<{ Params: { id: string } }>('/classes/:id', async (req, reply) => {
    if (!req.session.user) {
      return reply.status(401).send({ message: 'Unauthorized' });
    }
    const classId = parseInt(req.params.id);
    const classItem = await prisma.exerciseClass.findFirst({
      where: { id: classId, userId: req.session.user.id, deletedAt: null }
    });
    if (!classItem) {
      return reply.status(404).send({ message: 'Class not found' });
    }
    await prisma.exerciseClass.update({
      where: { id: classId },
      data: { deletedAt: new Date() }
    });
    return reply.status(200).send({ success: true });
  });

    done();
}

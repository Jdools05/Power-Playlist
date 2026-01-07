import { FastifyInstance } from 'fastify';
import type { Choreography, CreateChoreographyInput } from '@power-playlist/shared';
import { prisma } from '../db.js';
import { toSharedChoreography } from '../adapters.js';

export function registerChoreographyRoutes(fastify: FastifyInstance, options: any, done: () => void) {
    // CRUD endpoints for Choreographies
    fastify.get('/choreographies', async (request, reply) => {
    if (!request.session.user) {
        return reply.status(401).send({ message: 'Unauthorized' });
    }
    const choreographies = await prisma.choreography.findMany({
        where: { userId: request.session.user.id }
    });
    return choreographies.map(toSharedChoreography);
    });
    fastify.get<{ Params: { id: string } }>('/choreographies/:id', async (req, reply) => {
    if (!req.session.user) {
        return reply.status(401).send({ message: 'Unauthorized' });
    }
    const choreography = await prisma.choreography.findFirst({
        where: { id: +req.params.id, userId: req.session.user.id }
    });
    if (!choreography) {
        return reply.status(404).send({ message: 'Choreography not found' });
    }
    return toSharedChoreography(choreography);
    });
    fastify.post<{ Body: CreateChoreographyInput }>('/choreographies', async (req, reply) => {
    if (!req.session.user) {
        return reply.status(401).send({ message: 'Unauthorized' });
    }
    const newChoreography = await prisma.choreography.create({
        data: {
            ...req.body,
            userId: req.session.user.id
        }
    });
    return toSharedChoreography(newChoreography);
    });

    done();
}

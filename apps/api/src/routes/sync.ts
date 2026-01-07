import { FastifyInstance } from 'fastify';
import { prisma } from '../db.js';
import { toSharedSong, toSharedPlaylist, toSharedClass, toSharedTag, toSharedChoreography } from '../adapters.js';
import { Song, Playlist, ExerciseClass, Tag, Choreography } from '@power-playlist/shared';

export function registerSyncRoutes(fastify: FastifyInstance, options: any, done: () => void) {
    fastify.get('/data', async (request, reply) => {
        if (!request.session.user) {
            return reply.status(401).send({ message: 'Unauthorized' });
        }

        const userId = request.session.user.id;

        const [songs, playlists, classes, tags, choreographies] = await Promise.all([
            prisma.song.findMany({ where: { userId }, include: { classes: true, tags: true } }),
            prisma.playlist.findMany({ where: { userId }, include: { songs: true } }),
            prisma.exerciseClass.findMany({ where: { userId } }),
            prisma.tag.findMany({ where: { userId } }),
            prisma.choreography.findMany({ where: { userId } })
        ]);

        return {
            songs: songs.map(toSharedSong),
            playlists: playlists.map(toSharedPlaylist),
            classes: classes.map(toSharedClass),
            tags: tags.map(toSharedTag),
            choreographies: choreographies.map(toSharedChoreography)
        };
    });

    fastify.post('/sync', async (request, reply) => {
        if (!request.session.user) {
            return reply.status(401).send({ message: 'Unauthorized' });
        }

        const userId = request.session.user.id;
        const { songs, playlists, classes, tags, choreographies } = request.body as {
            songs: Song[];
            playlists: Playlist[];
            classes: ExerciseClass[];
            tags: Tag[];
            choreographies: Choreography[];
        };

        try {
            await prisma.$transaction(async (tx) => {
                // Upsert classes
                for (const exClass of classes) {
                    await tx.exerciseClass.upsert({
                        where: { id: exClass.id || -1 },
                        update: { name: exClass.name, description: exClass.description },
                        create: { name: exClass.name, description: exClass.description, userId }
                    });
                }

                // Upsert tags
                for (const tag of tags) {
                    await tx.tag.upsert({
                        where: { id: tag.id || -1 },
                        update: { name: tag.name, color: tag.color },
                        create: { name: tag.name, color: tag.color, userId }
                    });
                }

                // Upsert songs
                for (const song of songs) {
                    const { classIds, tagIds, ...songData } = song;
                    
                    const existingClassIds = classIds.length > 0 
                        ? (await tx.exerciseClass.findMany({ 
                            where: { id: { in: classIds }, userId } 
                        })).map(c => c.id)
                        : [];
                    
                    const existingTagIds = tagIds.length > 0
                        ? (await tx.tag.findMany({ 
                            where: { id: { in: tagIds }, userId } 
                        })).map(t => t.id)
                        : [];
                    
                    await tx.song.upsert({
                        where: { id: song.id || -1 },
                        update: { 
                            ...songData,
                            classes: { set: existingClassIds.map(id => ({ id })) },
                            tags: { set: existingTagIds.map(id => ({ id })) }
                        },
                        create: {
                            ...songData,
                            userId,
                            classes: existingClassIds.length > 0 ? { connect: existingClassIds.map(id => ({ id })) } : undefined,
                            tags: existingTagIds.length > 0 ? { connect: existingTagIds.map(id => ({ id })) } : undefined
                        }
                    });
                }

                // Upsert playlists
                for (const playlist of playlists) {
                    const { songIds, ...playlistData } = playlist;
                    
                    const existingSongIds = songIds.length > 0
                        ? (await tx.song.findMany({ 
                            where: { id: { in: songIds }, userId } 
                        })).map(s => s.id)
                        : [];
                    
                    await tx.playlist.upsert({
                        where: { id: playlist.id || -1 },
                        update: { 
                            ...playlistData,
                            songs: { set: existingSongIds.map(id => ({ id })) }
                        },
                        create: {
                            ...playlistData,
                            userId,
                            songs: existingSongIds.length > 0 ? { connect: existingSongIds.map(id => ({ id })) } : undefined
                        }
                    });
                }

                // Upsert choreographies
                for (const choreography of choreographies) {
                    await tx.choreography.upsert({
                        where: { id: choreography.id || -1 },
                        update: { ...choreography },
                        create: { ...choreography, userId }
                    });
                }
            });

            return { message: 'Sync successful' };
        } catch (error) {
            fastify.log.error(error);
            return reply.status(500).send({ message: 'Sync failed' });
        }
    });

    done();
}

import { FastifyInstance } from 'fastify';
import { alignAutoIncrementSequences, prisma } from '../db.js';
import { toSharedSong, toSharedPlaylist, toSharedClass, toSharedTag } from '../adapters.js';
import { Song, Playlist, ExerciseClass, Tag } from '@power-playlist/shared';
import { Prisma } from '@prisma/client';

export function registerSyncRoutes(fastify: FastifyInstance, options: any, done: () => void) {
    fastify.get('/data', async (request, reply) => {
        if (!request.session.user) {
            return reply.status(401).send({ message: 'Unauthorized' });
        }

        const userId = request.session.user.id;

        const [songs, playlists, classes, tags] = await Promise.all([
            prisma.song.findMany({ where: { userId, deletedAt: null }, include: { classes: true, tags: true } }),
            prisma.playlist.findMany({ 
                where: { userId, deletedAt: null },
                include: {
                    songs: {
                        where: { deletedAt: null }
                    }
                }
            }),
            prisma.exerciseClass.findMany({ where: { userId, deletedAt: null } }),
            prisma.tag.findMany({ where: { userId, deletedAt: null } })
        ]);

        return {
            songs: songs.map(toSharedSong),
            playlists: playlists.map(toSharedPlaylist),
            classes: classes.map(toSharedClass),
            tags: tags.map(toSharedTag)
        };
    });

    fastify.post('/sync', async (request, reply) => {
        if (!request.session.user) {
            return reply.status(401).send({ message: 'Unauthorized' });
        }

        const userId = request.session.user.id;
        const { songs, playlists, classes, tags } = request.body as {
            songs: Song[];
            playlists: Playlist[];
            classes: ExerciseClass[];
            tags: Tag[];
        };

        try {
            await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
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
                            where: { id: { in: classIds }, userId, deletedAt: null } 
                        })).map((c: { id: number }) => c.id)
                        : [];
                    
                    const existingTagIds = tagIds.length > 0
                        ? (await tx.tag.findMany({ 
                            where: { id: { in: tagIds }, userId, deletedAt: null } 
                        })).map((t: { id: number }) => t.id)
                        : [];
                    
                    await tx.song.upsert({
                        where: { id: song.id || -1 },
                        update: { 
                            ...songData,
                            classes: { set: existingClassIds.map((id: number) => ({ id })) },
                            tags: { set: existingTagIds.map((id: number) => ({ id })) }
                        },
                        create: {
                            ...songData,
                            userId,
                            classes: existingClassIds.length > 0 ? { connect: existingClassIds.map((id: number) => ({ id })) } : undefined,
                            tags: existingTagIds.length > 0 ? { connect: existingTagIds.map((id: number) => ({ id })) } : undefined
                        }
                    });
                }

                // Upsert playlists
                for (const playlist of playlists) {
                    const { songIds, ...playlistData } = playlist;
                    
                    const existingSongIds = songIds.length > 0
                        ? (await tx.song.findMany({ 
                            where: { id: { in: songIds }, userId, deletedAt: null } 
                        })).map((s: { id: number }) => s.id)
                        : [];
                    
                    const orderedSongIds = songIds.filter(id => existingSongIds.includes(id));
                    
                    await tx.playlist.upsert({
                        where: { id: playlist.id || -1 },
                        update: { 
                            ...playlistData,
                            songIds: orderedSongIds,
                            songs: { set: existingSongIds.map((id: number) => ({ id })) }
                        },
                        create: {
                            ...playlistData,
                            songIds: orderedSongIds,
                            userId,
                            songs: existingSongIds.length > 0 ? { connect: existingSongIds.map((id: number) => ({ id })) } : undefined
                        }
                    });
                }
            });

            await alignAutoIncrementSequences();

            return { message: 'Sync successful' };
        } catch (error) {
            fastify.log.error(error);
            return reply.status(500).send({ message: 'Sync failed' });
        }
    });

    done();
}

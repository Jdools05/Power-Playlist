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
        const body = (request.body ?? {}) as {
            songs?: Song[];
            playlists?: Playlist[];
            classes?: ExerciseClass[];
            tags?: Tag[];
            offlineSync?: boolean;
        };
        const songs = Array.isArray(body.songs) ? body.songs : [];
        const playlists = Array.isArray(body.playlists) ? body.playlists : [];
        const classes = Array.isArray(body.classes) ? body.classes : [];
        const tags = Array.isArray(body.tags) ? body.tags : [];
        const isOfflineSync = body.offlineSync === true;

        try {
            const summary = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
                const classIdMap = new Map<number, number>();
                const tagIdMap = new Map<number, number>();
                const songIdMap = new Map<number, number>();

                let classesSynced = 0;
                let tagsSynced = 0;
                let songsSynced = 0;
                let playlistsSynced = 0;

                // Helper: determine whether an entity's numeric id refers to a server record
                // owned by this user or is only a local IndexedDB id from a signed-out session.
                const canMatchById = (entityUserId: string | undefined, id: number | undefined): id is number => {
                    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
                        return false;
                    }
                    if (isOfflineSync) {
                        return entityUserId === userId;
                    }
                    return !entityUserId || entityUserId === userId;
                };

                // Upsert classes (scoped strictly to userId)
                for (const exClass of classes) {
                    const localId = exClass.id;
                    let target = canMatchById(exClass.userId, localId)
                        ? await tx.exerciseClass.findFirst({ where: { id: localId, userId, deletedAt: null } })
                        : null;

                    if (!target && isOfflineSync) {
                        target = await tx.exerciseClass.findFirst({
                            where: { name: exClass.name, userId, deletedAt: null },
                        });
                    }

                    if (target) {
                        await tx.exerciseClass.update({
                            where: { id: target.id },
                            data: { name: exClass.name, description: exClass.description ?? null },
                        });
                        if (typeof localId === 'number') classIdMap.set(localId, target.id);
                    } else {
                        const created = await tx.exerciseClass.create({
                            data: { name: exClass.name, description: exClass.description ?? null, userId },
                        });
                        if (typeof localId === 'number') classIdMap.set(localId, created.id);
                    }
                    classesSynced++;
                }

                // Upsert tags (scoped strictly to userId)
                for (const tag of tags) {
                    const localId = tag.id;
                    let target = canMatchById(tag.userId, localId)
                        ? await tx.tag.findFirst({ where: { id: localId, userId, deletedAt: null } })
                        : null;

                    if (!target && isOfflineSync) {
                        target = await tx.tag.findFirst({
                            where: { name: tag.name, userId, deletedAt: null },
                        });
                    }

                    if (target) {
                        await tx.tag.update({
                            where: { id: target.id },
                            data: { name: tag.name, color: tag.color ?? null },
                        });
                        if (typeof localId === 'number') tagIdMap.set(localId, target.id);
                    } else {
                        const created = await tx.tag.create({
                            data: { name: tag.name, color: tag.color ?? null, userId },
                        });
                        if (typeof localId === 'number') tagIdMap.set(localId, created.id);
                    }
                    tagsSynced++;
                }

                const remapIds = (ids: number[] | undefined, idMap: Map<number, number>): number[] => {
                    if (!Array.isArray(ids) || ids.length === 0) return [];
                    return Array.from(
                        new Set(
                            ids
                                .map((id) => idMap.get(id) ?? id)
                                .filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0)
                        )
                    );
                };

                // Upsert songs (scoped strictly to userId, remapping class/tag IDs)
                for (const song of songs) {
                    const localId = song.id;
                    const mappedClassIds = remapIds(song.classIds, classIdMap);
                    const mappedTagIds = remapIds(song.tagIds, tagIdMap);

                    const existingClassIds = mappedClassIds.length > 0
                        ? (await tx.exerciseClass.findMany({
                            where: { id: { in: mappedClassIds }, userId, deletedAt: null },
                            select: { id: true },
                        })).map((c: { id: number }) => c.id)
                        : [];

                    const existingTagIds = mappedTagIds.length > 0
                        ? (await tx.tag.findMany({
                            where: { id: { in: mappedTagIds }, userId, deletedAt: null },
                            select: { id: true },
                        })).map((t: { id: number }) => t.id)
                        : [];

                    const songFields = {
                        name: song.name,
                        durationSeconds: song.durationSeconds,
                        spotifyId: song.spotifyId ?? null,
                        albumArtUrl: song.albumArtUrl ?? null,
                        usesWeights: song.usesWeights ?? null,
                        weightCategory: song.weightCategory ?? null,
                    };

                    let target = canMatchById(song.userId, localId)
                        ? await tx.song.findFirst({ where: { id: localId, userId, deletedAt: null } })
                        : null;

                    if (!target && song.spotifyId) {
                        target = await tx.song.findFirst({
                            where: { spotifyId: song.spotifyId, userId, deletedAt: null },
                        });
                    }

                    if (!target && isOfflineSync) {
                        target = await tx.song.findFirst({
                            where: { name: song.name, durationSeconds: song.durationSeconds, userId, deletedAt: null },
                        });
                    }

                    if (target) {
                        await tx.song.update({
                            where: { id: target.id },
                            data: {
                                ...songFields,
                                classes: { set: existingClassIds.map((id: number) => ({ id })) },
                                tags: { set: existingTagIds.map((id: number) => ({ id })) },
                            },
                        });
                        if (typeof localId === 'number') songIdMap.set(localId, target.id);
                    } else {
                        const created = await tx.song.create({
                            data: {
                                ...songFields,
                                userId,
                                classes: existingClassIds.length > 0 ? { connect: existingClassIds.map((id: number) => ({ id })) } : undefined,
                                tags: existingTagIds.length > 0 ? { connect: existingTagIds.map((id: number) => ({ id })) } : undefined,
                            },
                        });
                        if (typeof localId === 'number') songIdMap.set(localId, created.id);
                    }
                    songsSynced++;
                }

                // Upsert playlists (scoped strictly to userId, remapping song IDs)
                for (const playlist of playlists) {
                    const localId = playlist.id;
                    const mappedSongIds = remapIds(playlist.songIds, songIdMap);

                    const existingSongIds = mappedSongIds.length > 0
                        ? (await tx.song.findMany({
                            where: { id: { in: mappedSongIds }, userId, deletedAt: null },
                            select: { id: true },
                        })).map((s: { id: number }) => s.id)
                        : [];

                    const existingSongIdSet = new Set(existingSongIds);
                    const orderedSongIds = mappedSongIds.filter(id => existingSongIdSet.has(id));

                    const playlistFields = {
                        name: playlist.name,
                        description: playlist.description ?? null,
                        spotifyPlaylistId: playlist.spotifyPlaylistId ?? null,
                        songIds: orderedSongIds,
                    };

                    let target = canMatchById(playlist.userId, localId)
                        ? await tx.playlist.findFirst({ where: { id: localId, userId, deletedAt: null } })
                        : null;

                    if (!target && playlist.spotifyPlaylistId) {
                        target = await tx.playlist.findFirst({
                            where: { spotifyPlaylistId: playlist.spotifyPlaylistId, userId, deletedAt: null },
                        });
                    }

                    if (!target && isOfflineSync) {
                        target = await tx.playlist.findFirst({
                            where: { name: playlist.name, userId, deletedAt: null },
                        });
                    }

                    if (target) {
                        await tx.playlist.update({
                            where: { id: target.id },
                            data: {
                                ...playlistFields,
                                songs: { set: existingSongIds.map((id: number) => ({ id })) },
                            },
                        });
                    } else {
                        await tx.playlist.create({
                            data: {
                                ...playlistFields,
                                userId,
                                songs: existingSongIds.length > 0 ? { connect: existingSongIds.map((id: number) => ({ id })) } : undefined,
                            },
                        });
                    }
                    playlistsSynced++;
                }

                return { classesSynced, tagsSynced, songsSynced, playlistsSynced };
            }, { maxWait: 10000, timeout: 30000 });

            await alignAutoIncrementSequences();

            return { message: 'Sync successful', summary };
        } catch (error) {
            fastify.log.error(error);
            return reply.status(500).send({ message: 'Sync failed' });
        }
    });

    done();
}

import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import type { Playlist, Song, Choreography, ExerciseClass, Tag } from '@power-playlist/shared';
import { db } from './db';
import { registerAuthRoutes } from './auth';

const fastify = Fastify({
  logger: true
});

// Register CORS
fastify.register(cors, {
  origin: 'http://dev-ubuntu.taile4e2f7.ts.net:5173', // Allow only the frontend origin
  credentials: true, // Allow cookies to be sent
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
});

// Register cookie and session plugins
fastify.register(cookie);
fastify.register(session, {
  secret: 'a-very-long-and-random-secret-string-for-session', // CHANGE THIS in production
  cookie: {
    secure: false, // Set to true in production (requires HTTPS)
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'lax' // Explicitly set SameSite to Lax
  }
});

// Register authentication routes
registerAuthRoutes(fastify);


// Health check endpoint
fastify.get('/health', async (request, reply) => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'power-playlist-api'
  };
});

// Example endpoint demonstrating shared types
fastify.get('/api/info', async (request, reply) => {
  return {
    message: 'Power Playlist API',
    version: '1.0.0',
    features: [
      'Shared TypeScript types',
      'Fastify framework',
      'Ready for Spotify integration'
    ]
  };
});

// Sync endpoint to receive all data from the client
fastify.post('/api/v1/sync', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }

  const { songs, playlists, classes, tags, choreographies } = request.body as {
    songs: Song[];
    playlists: Playlist[];
    classes: ExerciseClass[];
    tags: Tag[];
    choreographies: Choreography[];
  };

  // Filter out the old data for the current user
  const userId = request.session.user.id;
  db.songs = db.songs.filter(s => s.userId !== userId);
  db.playlists = db.playlists.filter(p => p.userId !== userId);
  db.classes = db.classes.filter(c => c.userId !== userId);
  db.tags = db.tags.filter(t => t.userId !== userId);
  db.choreographies = db.choreographies.filter(c => c.userId !== userId);

  // Add the new data from the client
  db.songs.push(...(songs || []).map(s => ({ ...s, userId })));
  db.playlists.push(...(playlists || []).map(p => ({ ...p, userId })));
  db.classes.push(...(classes || []).map(c => ({ ...c, userId })));
  db.tags.push(...(tags || []).map(t => ({ ...t, userId })));
  db.choreographies.push(...(choreographies || []).map(c => ({ ...c, userId })));

  fastify.log.info(`Database synced for user ${userId}`);

  return { status: 'success', message: 'Data synced successfully' };
});

// CRUD endpoints for Songs
fastify.get('/api/v1/songs', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  return db.songs.filter(s => s.userId === request.session.user!.id);
});
fastify.get<{ Params: { id: string } }>('/api/v1/songs/:id', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const song = db.songs.find(s => s.id === +req.params.id && s.userId === req.session.user!.id);
  if (!song) {
    return reply.status(404).send({ message: 'Song not found' });
  }
  return song;
});
fastify.post<{ Body: Song }>('/api/v1/songs', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const newSong = { ...req.body, id: db.songs.length + 1, userId: req.session.user.id, createdAt: new Date(), updatedAt: new Date() };
  db.songs.push(newSong);
  return newSong;
});

// CRUD endpoints for Playlists
fastify.get('/api/v1/playlists', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  return db.playlists.filter(p => p.userId === request.session.user!.id);
});
fastify.get<{ Params: { id: string } }>('/api/v1/playlists/:id', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const playlist = db.playlists.find(p => p.id === +req.params.id && p.userId === req.session.user!.id);
  if (!playlist) {
    return reply.status(404).send({ message: 'Playlist not found' });
  }
  return playlist;
});
fastify.post<{ Body: Playlist }>('/api/v1/playlists', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const newPlaylist = { ...req.body, id: db.playlists.length + 1, userId: req.session.user.id, createdAt: new Date(), updatedAt: new Date() };
  db.playlists.push(newPlaylist);
  return newPlaylist;
});

// CRUD endpoints for Classes
fastify.get('/api/v1/classes', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  return db.classes.filter(c => c.userId === request.session.user!.id);
});
fastify.get<{ Params: { id: string } }>('/api/v1/classes/:id', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const classItem = db.classes.find(c => c.id === +req.params.id && c.userId === req.session.user!.id);
  if (!classItem) {
    return reply.status(404).send({ message: 'Class not found' });
  }
  return classItem;
});
fastify.post<{ Body: ExerciseClass }>('/api/v1/classes', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const newClass = { ...req.body, id: db.classes.length + 1, userId: req.session.user.id, createdAt: new Date(), updatedAt: new Date() };
  db.classes.push(newClass);
  return newClass;
});

// CRUD endpoints for Tags
fastify.get('/api/v1/tags', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  return db.tags.filter(t => t.userId === request.session.user!.id);
});
fastify.get<{ Params: { id: string } }>('/api/v1/tags/:id', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const tag = db.tags.find(t => t.id === +req.params.id && t.userId === req.session.user!.id);
  if (!tag) {
    return reply.status(404).send({ message: 'Tag not found' });
  }
  return tag;
});
fastify.post<{ Body: Tag }>('/api/v1/tags', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const newTag = { ...req.body, id: db.tags.length + 1, userId: req.session.user.id, createdAt: new Date(), updatedAt: new Date() };
  db.tags.push(newTag);
  return newTag;
});

// CRUD endpoints for Choreographies
fastify.get('/api/v1/choreographies', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  return db.choreographies.filter(c => c.userId === request.session.user!.id);
});
fastify.get<{ Params: { id: string } }>('/api/v1/choreographies/:id', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const choreography = db.choreographies.find(c => c.id === +req.params.id && c.userId === req.session.user!.id);
  if (!choreography) {
    return reply.status(404).send({ message: 'Choreography not found' });
  }
  return choreography;
});
fastify.post<{ Body: Choreography }>('/api/v1/choreographies', async (req, reply) => {
  if (!req.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }
  const newChoreography = { ...req.body, id: db.choreographies.length + 1, userId: req.session.user.id, createdAt: new Date(), updatedAt: new Date() };
  db.choreographies.push(newChoreography);
  return newChoreography;
});

fastify.put('/api/user/settings/theme', async (request, reply) => {
  if (!request.session.user) {
    return reply.status(401).send({ message: 'Unauthorized' });
  }

  const { isDarkMode } = request.body as { isDarkMode: boolean };

  const userIndex = db.users.findIndex(u => u.id === request.session.user!.id);

  if (userIndex === -1) {
    return reply.status(404).send({ message: 'User not found' });
  }

  db.users[userIndex].darkMode = isDarkMode;
  db.users[userIndex].updatedAt = new Date(); // Update timestamp

  fastify.log.info(`User ${db.users[userIndex].name} updated dark mode to ${isDarkMode}`);

  return { status: 'success', message: 'Theme preference updated', user: db.users[userIndex] };
});

const start = async () => {
  try {
    let port = parseInt(process.env.PORT || '3000', 10);
    let host = process.env.HOST || '0.0.0.0';

    if (process.env.VITE_API_BASE_URL) {
      const apiUrl = new URL(process.env.VITE_API_BASE_URL);
      port = parseInt(apiUrl.port, 10);
      host = apiUrl.hostname;
    }

    await fastify.listen({ port, host });
    console.log(`🚀 Server ready at http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();

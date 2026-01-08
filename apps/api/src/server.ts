import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

process.on('unhandledRejection', (reason, promise) => {
  console.error('--- UNHANDLED REJECTION ---');
  console.error('Unhandled Rejection at:', promise);
  console.error('Reason:', reason);
});


import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import session from '@fastify/session';

import { registerAuthRoutes } from './auth.js';

const fastify = Fastify({
  logger: true,
  trustProxy: true
});

fastify.addHook('onRequest', async (request, reply) => {
  console.log('--- Incoming Request ---');
  console.log('Method:', request.method);
  console.log('URL:', request.url);
  console.log('Hostname:', request.hostname);
  console.log('Protocol:', request.protocol);
  console.log('Headers:', request.headers);
  console.log('------------------------');
});

const allowedOrigins = [
  process.env.VITE_API_BASE_URL,
  process.env.VITE_FRONTEND_BASE_URL
].filter(Boolean) as string[];

// Register CORS
fastify.register(cors, {
  origin: allowedOrigins,
  credentials: true, // Allow cookies to be sent
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
});

// Register cookie and session plugins
fastify.register(cookie);
fastify.register(session, {
  secret: 'a-very-long-and-random-secret-string-for-session', // CHANGE THIS in production
  cookie: {
    secure: true, // Set to true in production (requires HTTPS)
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'none' // Explicitly set SameSite to None for cross-site cookie
  }
});

import { registerSongRoutes } from './routes/songs.js';
import { registerPlaylistRoutes } from './routes/playlists.js';
import { registerClassRoutes } from './routes/classes.js';
import { registerTagRoutes } from './routes/tags.js';
import { registerChoreographyRoutes } from './routes/choreographies.js';
import { registerSyncRoutes } from './routes/sync.js';

fastify.register(registerAuthRoutes, { prefix: '/api' });

// Register CRUD routes
fastify.register(registerSongRoutes, { prefix: '/api' });
fastify.register(registerPlaylistRoutes, { prefix: '/api' });
fastify.register(registerClassRoutes, { prefix: '/api' });
fastify.register(registerTagRoutes, { prefix: '/api' });
fastify.register(registerChoreographyRoutes, { prefix: '/api' });
fastify.register(registerSyncRoutes, { prefix: '/api' });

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

const start = async () => {
  try {
    const port = parseInt(process.env.PORT || '3000', 10);
    let host = process.env.HOST || '0.0.0.0';

    if (process.env.VITE_API_BASE_URL) {
      const apiUrl = new URL(process.env.VITE_API_BASE_URL);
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

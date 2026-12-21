import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });




import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import session from '@fastify/session';

import { registerAuthRoutes } from './auth.js';
import { alignAutoIncrementSequences } from './db.js';

const fastify = Fastify({
  logger: true,
  trustProxy: true
});

const allowedOrigins = [
  process.env.VITE_API_BASE_URL,
  process.env.VITE_FRONTEND_BASE_URL
].filter(Boolean) as string[];

const isProduction = process.env.VITE_IS_PRODUCTION === 'true';

if (isProduction && !process.env.SESSION_SECRET) {
  fastify.log.warn('SESSION_SECRET is not set in production! Configure a strong random secret.');
}

// Register CORS
fastify.register(cors, {
  origin: allowedOrigins,
  credentials: true, // Allow cookies to be sent
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
});

// Register cookie and session plugins
fastify.register(cookie);
fastify.register(session, {
  secret: process.env.SESSION_SECRET || 'a-very-long-and-random-secret-string-for-session', // CHANGE THIS in production
  cookie: {
    path: '/',
    secure: 'auto',
    httpOnly: true,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    sameSite: 'lax'
  }
});

import { registerSongRoutes } from './routes/songs.js';
import { registerPlaylistRoutes } from './routes/playlists.js';
import { registerClassRoutes } from './routes/classes.js';
import { registerTagRoutes } from './routes/tags.js';
import { registerSyncRoutes } from './routes/sync.js';
import { registerSpotifyAuthRoutes } from './routes/spotify-auth.js';
import { registerSpotifyRoutes } from './routes/spotify.js';

fastify.register(registerAuthRoutes, { prefix: '/api' });

// Register CRUD routes
fastify.register(registerSongRoutes, { prefix: '/api' });
fastify.register(registerPlaylistRoutes, { prefix: '/api' });
fastify.register(registerClassRoutes, { prefix: '/api' });
fastify.register(registerTagRoutes, { prefix: '/api' });
fastify.register(registerSyncRoutes, { prefix: '/api' });

// Register Spotify routes
fastify.register(registerSpotifyAuthRoutes, { prefix: '/api' });
fastify.register(registerSpotifyRoutes, { prefix: '/api' });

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
    const host = '0.0.0.0';

    await alignAutoIncrementSequences();
    await fastify.listen({ port, host });
    console.log(`🚀 Server ready at http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();

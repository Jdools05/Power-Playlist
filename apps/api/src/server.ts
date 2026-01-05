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

import { registerAuthRoutes } from './auth.js';

const fastify = Fastify({
  logger: true
});

// Register CORS
fastify.register(cors, {
  origin: ['http://dev-ubuntu.taile4e2f7.ts.net:5173', 'http://dev-ubuntu.taile4e2f7.ts.net:4173'], // Allow only the frontend origin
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

import { registerSongRoutes } from './routes/songs.js';
import { registerPlaylistRoutes } from './routes/playlists.js';
import { registerClassRoutes } from './routes/classes.js';
import { registerTagRoutes } from './routes/tags.js';
import { registerChoreographyRoutes } from './routes/choreographies.js';
import { registerSyncRoutes } from './routes/sync.js';

// Register authentication routes
registerAuthRoutes(fastify);

// Register CRUD routes
registerSongRoutes(fastify);
registerPlaylistRoutes(fastify);
registerClassRoutes(fastify);
registerTagRoutes(fastify);
registerChoreographyRoutes(fastify);
registerSyncRoutes(fastify);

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

import { FastifyInstance } from 'fastify';
import * as spotifyService from '../services/spotifyService.js';
import { SpotifyApiError } from '../services/spotifyService.js';
import { SpotifyTokenError } from '../services/spotifyTokenService.js';

function sendSpotifyError(
  fastify: FastifyInstance,
  reply: any,
  endpoint: string,
  error: unknown,
  fallbackMessage: string,
  forbiddenOverride?: string
) {
  let statusCode = 500;
  let code = 'spotify_error';
  let message = fallbackMessage;

  if (error instanceof SpotifyTokenError || error instanceof SpotifyApiError) {
    statusCode = error.statusCode;
    code = error.code;
    message = statusCode === 403 && forbiddenOverride ? forbiddenOverride : error.message;
  } else if (error instanceof Error && error.message) {
    message = fallbackMessage;
  }

  fastify.log.error(
    { err: error, endpoint, statusCode, code },
    `Spotify route error: ${endpoint}`
  );

  return reply.code(statusCode).send({ error: message, code });
}

export function registerSpotifyRoutes(
  fastify: FastifyInstance,
  options: any,
  done: () => void
) {
  // Middleware to ensure user is authenticated
  const ensureAuthenticated = async (request: any, reply: any) => {
    if (!request.session.user) {
      return reply.code(401).send({ error: 'Unauthorized. Please log in.' });
    }
  };

  // Search for tracks
  fastify.get('/spotify/search/tracks', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { q, limit = 10, offset = 0 } = request.query as {
        q?: string;
        limit?: number;
        offset?: number;
      };

      if (!q) {
        return reply.code(400).send({ error: 'Query parameter "q" is required' });
      }

      const userId = request.session.user!.id;
      const results = await spotifyService.searchTracks(
        userId,
        q,
        Number(limit),
        Number(offset)
      );

      return results;
    } catch (error: unknown) {
      return sendSpotifyError(fastify, reply, '/spotify/search/tracks', error, 'Failed to search Spotify tracks.');
    }
  });

  // Get track details
  fastify.get<{ Params: { id: string } }>('/spotify/tracks/:id', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const userId = request.session.user!.id;
      
      const track = await spotifyService.getTrack(userId, id);
      return track;
    } catch (error: unknown) {
      return sendSpotifyError(fastify, reply, '/spotify/tracks/:id', error, 'Failed to load Spotify track details.');
    }
  });

  // Get audio features for a track
  fastify.get<{ Params: { id: string } }>('/spotify/audio-features/:id', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const userId = request.session.user!.id;
      
      const features = await spotifyService.getAudioFeatures(userId, id);
      return features;
    } catch (error: unknown) {
      return sendSpotifyError(fastify, reply, '/spotify/audio-features/:id', error, 'Failed to load Spotify audio features.');
    }
  });

  // Get user's saved tracks
  fastify.get('/spotify/me/tracks', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { limit = 20, offset = 0 } = request.query as {
        limit?: number;
        offset?: number;
      };

      const userId = request.session.user!.id;
      const results = await spotifyService.getSavedTracks(
        userId,
        Number(limit),
        Number(offset)
      );

      return results;
    } catch (error: unknown) {
      return sendSpotifyError(fastify, reply, '/spotify/me/tracks', error, 'Failed to load Spotify saved tracks.');
    }
  });

  // Get user's playlists
  fastify.get('/spotify/me/playlists', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { limit = 20, offset = 0 } = request.query as {
        limit?: number;
        offset?: number;
      };

      const userId = request.session.user!.id;
      const results = await spotifyService.getUserPlaylists(
        userId,
        Number(limit),
        Number(offset)
      );

      return results;
    } catch (error: unknown) {
      return sendSpotifyError(fastify, reply, '/spotify/me/playlists', error, 'Failed to load Spotify playlists.');
    }
  });

  // Get playlist tracks
  fastify.get<{ Params: { id: string } }>('/spotify/playlists/:id/tracks', {
    preHandler: ensureAuthenticated,
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { limit = 20, offset = 0 } = request.query as {
        limit?: number;
        offset?: number;
      };

      const userId = request.session.user!.id;
      const results = await spotifyService.getPlaylistTracks(
        userId,
        id,
        Number(limit),
        Number(offset)
      );

      return results;
    } catch (error: unknown) {
      return sendSpotifyError(
        fastify,
        reply,
        '/spotify/playlists/:id/tracks',
        error,
        'Failed to load Spotify playlist tracks.',
        'This playlist is not accessible. It may be private or you may not have permission to view it.'
      );
    }
  });

  // Create Spotify playlist (optionally with ordered linked tracks)
  fastify.post<{ Body: { name?: string; description?: string; trackIds?: string[] } }>(
    '/spotify/playlists',
    { preHandler: ensureAuthenticated },
    async (request, reply) => {
      try {
        const { name, description, trackIds } = request.body || {};

        if (typeof name !== 'string' || !name.trim()) {
          return reply.code(400).send({ error: 'Body must include a non-empty playlist name' });
        }

        if (trackIds !== undefined && (!Array.isArray(trackIds) || trackIds.some((trackId) => typeof trackId !== 'string'))) {
          return reply.code(400).send({ error: 'trackIds must be a string array when provided' });
        }

        const userId = request.session.user!.id;
        const createResult = await spotifyService.createPlaylist(userId, name.trim(), description);

        const orderedTrackIds = trackIds ?? [];
        if (orderedTrackIds.length > 0) {
          await spotifyService.replacePlaylistItems(userId, createResult.playlistId, orderedTrackIds);
        }

        return {
          success: true,
          playlistId: createResult.playlistId,
          updatedTrackCount: orderedTrackIds.length,
        };
      } catch (error: unknown) {
        return sendSpotifyError(fastify, reply, 'POST /spotify/playlists', error, 'Failed to create Spotify playlist.');
      }
    }
  );

  // Replace playlist items to match app ordering
  fastify.put<{ Params: { id: string }; Body: { trackIds?: string[] } }>(
    '/spotify/playlists/:id/items',
    { preHandler: ensureAuthenticated },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { trackIds } = request.body || {};

        if (!Array.isArray(trackIds) || trackIds.some((trackId) => typeof trackId !== 'string')) {
          return reply.code(400).send({ error: 'Body must include trackIds as a string array' });
        }

        const userId = request.session.user!.id;
        const result = await spotifyService.replacePlaylistItems(userId, id, trackIds);

        return {
          success: true,
          snapshotId: result.snapshotId,
          updatedTrackCount: trackIds.length,
        };
      } catch (error: unknown) {
        return sendSpotifyError(
          fastify,
          reply,
          'PUT /spotify/playlists/:id/items',
          error,
          'Failed to update Spotify playlist.',
          'This playlist cannot be modified. Make sure it is yours or you have edit access.'
        );
      }
    }
  );

  done();
}

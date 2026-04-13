import { FastifyInstance } from 'fastify';
import * as spotifyService from '../services/spotifyService.js';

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
      const { q, limit = 20, offset = 0 } = request.query as {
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
    } catch (error: any) {
      console.error('Error searching tracks:', error);
      return reply.code(500).send({ error: error.message || 'Failed to search tracks' });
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
    } catch (error: any) {
      console.error('Error getting track:', error);
      return reply.code(500).send({ error: error.message || 'Failed to get track' });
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
    } catch (error: any) {
      console.error('Error getting audio features:', error);
      return reply.code(500).send({ error: error.message || 'Failed to get audio features' });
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
    } catch (error: any) {
      console.error('Error getting saved tracks:', error);
      return reply.code(500).send({ error: error.message || 'Failed to get saved tracks' });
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
    } catch (error: any) {
      console.error('Error getting playlists:', error);
      return reply.code(500).send({ error: error.message || 'Failed to get playlists' });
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
    } catch (error: any) {
      console.error('Error getting playlist tracks:', error);
      
      // Handle specific Spotify errors
      if (error.message?.includes('forbidden') || error.message?.includes('403')) {
        return reply.code(403).send({ 
          error: 'This playlist is not accessible. It may be private or you may not have permission to view it.' 
        });
      }
      
      return reply.code(500).send({ error: error.message || 'Failed to get playlist tracks' });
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
      } catch (error: any) {
        console.error('Error creating Spotify playlist:', error);
        return reply.code(500).send({ error: error.message || 'Failed to create Spotify playlist' });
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
      } catch (error: any) {
        console.error('Error updating Spotify playlist items:', error);

        if (error.message?.includes('forbidden') || error.message?.includes('403')) {
          return reply.code(403).send({
            error: 'This playlist cannot be modified. Make sure it is yours or you have edit access.',
          });
        }

        return reply.code(500).send({ error: error.message || 'Failed to update Spotify playlist' });
      }
    }
  );

  done();
}

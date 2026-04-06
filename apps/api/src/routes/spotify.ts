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

  done();
}

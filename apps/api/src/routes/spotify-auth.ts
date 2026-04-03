import { FastifyInstance } from 'fastify';
import axios from 'axios';
import { prisma } from '../db.js';
import { getUserProfile } from '../services/spotifyService.js';
import crypto from 'crypto';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';

// Scopes required for the application
const SPOTIFY_SCOPES = [
  'user-read-email',
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export function registerSpotifyAuthRoutes(
  fastify: FastifyInstance,
  options: any,
  done: () => void
) {
  // Initiate Spotify OAuth flow
  fastify.get('/auth/spotify', async (request, reply) => {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

    if (!clientId || !redirectUri) {
      return reply.code(500).send({ error: 'Spotify OAuth not configured' });
    }

    // Generate state for CSRF protection
    const state = crypto.randomBytes(16).toString('hex');
    
    // Store state in session for verification
    request.session.spotifyState = state;

    const authUrl = new URL(SPOTIFY_AUTH_URL);
    authUrl.searchParams.append('client_id', clientId);
    authUrl.searchParams.append('response_type', 'code');
    authUrl.searchParams.append('redirect_uri', redirectUri);
    authUrl.searchParams.append('scope', SPOTIFY_SCOPES);
    authUrl.searchParams.append('state', state);

    return reply.redirect(authUrl.toString());
  });

  // Spotify OAuth callback
  fastify.get('/auth/spotify/callback', async (request, reply) => {
    try {
      const { code, state, error } = request.query as {
        code?: string;
        state?: string;
        error?: string;
      };

      if (error) {
        console.error('Spotify OAuth error:', error);
        return reply.redirect(
          `${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/?spotify_error=${error}`
        );
      }

      if (!code) {
        return reply.code(400).send({ error: 'Missing authorization code' });
      }

      // Verify state parameter for CSRF protection
      if (!state || state !== request.session.spotifyState) {
        return reply.code(400).send({ error: 'Invalid state parameter' });
      }

      // Clear state from session
      delete request.session.spotifyState;

      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
      const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

      if (!clientId || !clientSecret || !redirectUri) {
        return reply.code(500).send({ error: 'Spotify OAuth not configured' });
      }

      // Exchange authorization code for tokens
      const params = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      });

      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

      const tokenResponse = await axios.post<SpotifyTokenResponse>(
        SPOTIFY_TOKEN_URL,
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': `Basic ${authHeader}`,
          },
        }
      );

      const { access_token, refresh_token, expires_in } = tokenResponse.data;

      // Get Spotify user profile
      const spotifyUser = await getUserProfile(access_token);

      // Check if user is logged in
      if (!request.session.user) {
        return reply.code(401).send({ 
          error: 'You must be logged in to connect Spotify. Please sign in with Google first.' 
        });
      }

      // Update user with Spotify credentials
      const tokenExpiry = new Date(Date.now() + expires_in * 1000);

      await prisma.user.update({
        where: { id: request.session.user.id },
        data: {
          spotifyUserId: spotifyUser.id,
          spotifyAccessToken: access_token,
          spotifyRefreshToken: refresh_token,
          spotifyTokenExpiry: tokenExpiry,
        },
      });

      // Redirect to frontend with success
      const redirectUrl = `${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/?spotify_connected=true`;
      return reply.redirect(redirectUrl);
    } catch (error: any) {
      console.error('Error in Spotify OAuth callback:', error.response?.data || error.message);
      return reply.redirect(
        `${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/?spotify_error=callback_failed`
      );
    }
  });

  // Disconnect Spotify
  fastify.post('/auth/spotify/disconnect', async (request, reply) => {
    if (!request.session.user) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }

    try {
      await prisma.user.update({
        where: { id: request.session.user.id },
        data: {
          spotifyUserId: null,
          spotifyAccessToken: null,
          spotifyRefreshToken: null,
          spotifyTokenExpiry: null,
        },
      });

      return reply.send({ message: 'Spotify disconnected successfully' });
    } catch (error) {
      console.error('Error disconnecting Spotify:', error);
      return reply.code(500).send({ error: 'Failed to disconnect Spotify' });
    }
  });

  done();
}

// Extend Fastify session type
declare module 'fastify' {
  interface Session {
    spotifyState?: string;
  }
}

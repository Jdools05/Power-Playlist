import { FastifyInstance } from 'fastify';
import axios from 'axios';
import { prisma } from '../db.js';
import { getUserProfile } from '../services/spotifyService.js';
import crypto from 'crypto';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';

/**
 * Spotify OAuth Scopes
 * - user-read-email: Access user's email address
 * - user-library-read: Access user's saved tracks and albums
 * - playlist-read-private: Access user's private playlists
 * - playlist-read-collaborative: Access collaborative playlists
 * - playlist-modify-public: Modify user's public playlists
 * - playlist-modify-private: Modify user's private playlists
 * - user-read-playback-state: Read current playback state
 * - user-modify-playback-state: Control playback (play, pause, skip, etc.)
 */
const SPOTIFY_SCOPES = [
  'user-read-email',
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

/**
 * Spotify OAuth error codes mapped to user-friendly messages
 */
const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'You cancelled the Spotify connection. You can try again when ready.',
  invalid_client: 'Spotify configuration error. Please contact support.',
  invalid_grant: 'Authorization code expired or invalid. Please try connecting again.',
  invalid_scope: 'Application permissions error. Please contact support.',
  server_error: 'Spotify is temporarily unavailable. Please try again later.',
  temporarily_unavailable: 'Spotify is temporarily unavailable. Please try again later.',
  invalid_request: 'Connection request failed. Please try again.',
  unauthorized_client: 'Application not authorized. Please contact support.',
  unsupported_response_type: 'Configuration error. Please contact support.',
  invalid_state: 'Security check failed. This may be a sign of a malicious attempt. Please try again.',
  callback_failed: 'Failed to complete Spotify connection. Please try again.',
  missing_code: 'Authorization failed. Please try again.',
  user_not_logged_in: 'Please sign in with Google first before connecting Spotify.',
  token_exchange_failed: 'Failed to obtain Spotify credentials. Please try again.',
  profile_fetch_failed: 'Failed to retrieve your Spotify profile. Please try again.',
};

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
}

/**
 * Generates a user-friendly error message for OAuth errors
 */
function getErrorMessage(errorCode: string): string {
  return OAUTH_ERROR_MESSAGES[errorCode] || 'An unexpected error occurred. Please try again.';
}

/**
 * Redirects user to frontend with error information
 */
function redirectWithError(reply: any, errorCode: string, details?: string) {
  const message = getErrorMessage(errorCode);
  const frontendUrl = process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173';
  const params = new URLSearchParams({
    spotify_error: errorCode,
    error_message: message,
  });
  
  if (details) {
    console.error(`Spotify OAuth Error [${errorCode}]:`, details);
  }
  
  return reply.redirect(`${frontendUrl}/?${params.toString()}`);
}

export function registerSpotifyAuthRoutes(
  fastify: FastifyInstance,
  options: any,
  done: () => void
) {
  /**
   * GET /api/auth/spotify
   * 
   * Initiates the Spotify OAuth 2.0 authorization flow.
   * 
   * Flow:
   * 1. Generates a random state parameter for CSRF protection
   * 2. Stores state in user's session
   * 3. Redirects user to Spotify's authorization page
   * 4. User grants/denies permissions
   * 5. Spotify redirects back to callback endpoint
   */
  fastify.get('/auth/spotify', async (request, reply) => {
    try {
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

      if (!clientId || !redirectUri) {
        console.error('Spotify OAuth configuration missing:', { 
          hasClientId: !!clientId, 
          hasRedirectUri: !!redirectUri 
        });
        return redirectWithError(reply, 'invalid_client', 'Missing Spotify credentials in server configuration');
      }

      // Generate cryptographically secure random state for CSRF protection
      const state = crypto.randomBytes(16).toString('hex');
      
      // Store state in session for verification in callback
      request.session.spotifyState = state;

      // Build Spotify authorization URL
      const authUrl = new URL(SPOTIFY_AUTH_URL);
      authUrl.searchParams.append('client_id', clientId);
      authUrl.searchParams.append('response_type', 'code');
      authUrl.searchParams.append('redirect_uri', redirectUri);
      authUrl.searchParams.append('scope', SPOTIFY_SCOPES);
      authUrl.searchParams.append('state', state);
      authUrl.searchParams.append('show_dialog', 'false'); // Don't force re-approval if already authorized

      console.log('Initiating Spotify OAuth flow with state:', state);
      return reply.redirect(authUrl.toString());
    } catch (error: any) {
      console.error('Error initiating Spotify OAuth:', error);
      return redirectWithError(reply, 'server_error', error.message);
    }
  });

  /**
   * GET /api/auth/spotify/callback
   * 
   * Handles the OAuth callback from Spotify after user authorization.
   * 
   * Flow:
   * 1. Receives authorization code and state from Spotify
   * 2. Validates state parameter to prevent CSRF attacks
   * 3. Exchanges authorization code for access/refresh tokens
   * 4. Fetches user's Spotify profile
   * 5. Updates user record with Spotify credentials
   * 6. Redirects back to frontend with success/error status
   */
  fastify.get('/auth/spotify/callback', async (request, reply) => {
    try {
      const { code, state, error } = request.query as {
        code?: string;
        state?: string;
        error?: string;
      };

      // Handle OAuth errors from Spotify (user denied, etc.)
      if (error) {
        console.error('Spotify OAuth denied or failed:', error);
        return redirectWithError(reply, error, `User denied authorization or OAuth error: ${error}`);
      }

      // Validate authorization code presence
      if (!code) {
        console.error('Spotify callback missing authorization code');
        return redirectWithError(reply, 'missing_code', 'Callback did not include authorization code');
      }

      // CSRF Protection: Verify state parameter matches what we sent
      if (!state || state !== request.session.spotifyState) {
        console.error('State mismatch:', { 
          received: state, 
          expected: request.session.spotifyState 
        });
        return redirectWithError(reply, 'invalid_state', 'State parameter validation failed');
      }

      // Clear state from session after successful verification
      delete request.session.spotifyState;

      // Verify server configuration
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
      const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

      if (!clientId || !clientSecret || !redirectUri) {
        console.error('Spotify OAuth configuration incomplete in callback');
        return redirectWithError(reply, 'invalid_client', 'Server configuration error');
      }

      // Check if user is authenticated with Google first
      if (!request.session.user) {
        console.error('User attempted Spotify connection without Google login');
        return redirectWithError(reply, 'user_not_logged_in', 'User must be logged in with Google first');
      }

      console.log(`Exchanging authorization code for user ${request.session.user.id}`);

      // Exchange authorization code for access and refresh tokens
      const params = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      });

      // Spotify requires Basic authentication with client credentials
      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

      let tokenResponse;
      try {
        tokenResponse = await axios.post<SpotifyTokenResponse>(
          SPOTIFY_TOKEN_URL,
          params.toString(),
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Authorization': `Basic ${authHeader}`,
            },
          }
        );
      } catch (tokenError: any) {
        const errorDetails = tokenError.response?.data?.error || 'unknown';
        console.error('Token exchange failed:', tokenError.response?.data || tokenError.message);
        return redirectWithError(reply, errorDetails, `Token exchange error: ${JSON.stringify(tokenError.response?.data)}`);
      }

      const { access_token, refresh_token, expires_in } = tokenResponse.data;

      // Fetch Spotify user profile to get their Spotify user ID
      let spotifyUser;
      try {
        spotifyUser = await getUserProfile(access_token);
        console.log(`Retrieved Spotify profile for user: ${spotifyUser.id}`);
      } catch (profileError: any) {
        console.error('Failed to fetch Spotify profile:', profileError.message);
        return redirectWithError(reply, 'profile_fetch_failed', profileError.message);
      }

      // Calculate token expiry time (with buffer)
      const tokenExpiry = new Date(Date.now() + expires_in * 1000);

      // Persist Spotify credentials to database
      await prisma.user.update({
        where: { id: request.session.user.id },
        data: {
          spotifyUserId: spotifyUser.id,
          spotifyAccessToken: access_token,
          spotifyRefreshToken: refresh_token,
          spotifyTokenExpiry: tokenExpiry,
        },
      });

      console.log(`Successfully connected Spotify account for user ${request.session.user.id}`);

      // Redirect to frontend with success flag
      const frontendUrl = process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173';
      return reply.redirect(`${frontendUrl}/?spotify_connected=true`);
    } catch (error: any) {
      // Catch-all for unexpected errors
      console.error('Unexpected error in Spotify OAuth callback:', error);
      return redirectWithError(reply, 'callback_failed', error.message);
    }
  });

  /**
   * POST /api/auth/spotify/disconnect
   * 
   * Disconnects user's Spotify account from Power Playlist.
   * 
   * Important: This ONLY removes the OAuth tokens and connection.
   * It does NOT delete songs that were imported from Spotify (they have spotifyId set).
   * This allows users to disconnect and reconnect without losing their music library.
   */
  fastify.post('/auth/spotify/disconnect', async (request, reply) => {
    if (!request.session.user) {
      return reply.code(401).send({ 
        error: 'Unauthorized',
        message: 'You must be logged in to disconnect Spotify' 
      });
    }

    try {
      const userId = request.session.user.id;
      
      // Clear Spotify OAuth credentials from user record
      // Note: Songs with spotifyId remain intact
      await prisma.user.update({
        where: { id: userId },
        data: {
          spotifyUserId: null,
          spotifyAccessToken: null,
          spotifyRefreshToken: null,
          spotifyTokenExpiry: null,
        },
      });

      console.log(`User ${userId} disconnected Spotify account`);

      return reply.send({ 
        success: true,
        message: 'Spotify disconnected successfully. Your imported songs remain in your library.' 
      });
    } catch (error: any) {
      console.error('Error disconnecting Spotify:', error);
      return reply.code(500).send({ 
        error: 'Failed to disconnect Spotify',
        message: 'An error occurred while disconnecting your Spotify account. Please try again.' 
      });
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

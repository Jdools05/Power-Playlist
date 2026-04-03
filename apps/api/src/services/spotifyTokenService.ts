import { prisma } from '../db.js';
import axios from 'axios';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';

/**
 * Token Expiry Buffer
 * 
 * We refresh tokens 5 minutes before they actually expire to avoid race conditions
 * where a token expires between the check and the actual API call.
 */
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000; // 5 minutes

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
}

/**
 * Refreshes or returns a valid Spotify access token for a user.
 * 
 * This function implements automatic token refresh with the following logic:
 * 1. Checks if current token is still valid (with 5-minute buffer)
 * 2. If valid, returns existing token immediately
 * 3. If expired/expiring, uses refresh token to get new access token
 * 4. Updates database with new token and expiry
 * 5. Returns fresh access token
 * 
 * This is the core of the "tokens are refreshed automatically" requirement.
 * All Spotify API calls should use this function via makeSpotifyRequest().
 * 
 * @param userId - The Power Playlist user ID
 * @returns Valid Spotify access token
 * @throws Error if user doesn't have Spotify connected or refresh fails
 */
export async function refreshSpotifyToken(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      spotifyRefreshToken: true,
      spotifyAccessToken: true,
      spotifyTokenExpiry: true,
    },
  });

  if (!user || !user.spotifyRefreshToken) {
    throw new Error('User does not have Spotify connected');
  }

  // Check if token is still valid (with buffer)
  if (user.spotifyTokenExpiry && user.spotifyAccessToken) {
    const now = new Date();
    const expiryWithBuffer = new Date(user.spotifyTokenExpiry.getTime() - TOKEN_EXPIRY_BUFFER_MS);
    
    // Token still valid for at least 5 more minutes
    if (now < expiryWithBuffer) {
      console.log(`Token for user ${userId} is still valid until ${user.spotifyTokenExpiry.toISOString()}`);
      return user.spotifyAccessToken;
    }
    
    console.log(`Token for user ${userId} expired or expiring soon, refreshing...`);
  }

  // Token expired or about to expire - refresh it using OAuth refresh_token grant
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Spotify credentials not configured');
  }

  // Prepare refresh token request (OAuth 2.0 refresh_token grant)
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: user.spotifyRefreshToken,
  });

  // Spotify requires Basic authentication with client credentials
  const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  try {
    const response = await axios.post<SpotifyTokenResponse>(
      SPOTIFY_TOKEN_URL,
      params.toString(),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${authHeader}`,
        },
      }
    );

    const { access_token, expires_in, refresh_token } = response.data;
    const newExpiry = new Date(Date.now() + expires_in * 1000);

    // Update user with new token and expiry
    // Note: Spotify may optionally return a new refresh_token; if so, update it
    await prisma.user.update({
      where: { id: userId },
      data: {
        spotifyAccessToken: access_token,
        spotifyTokenExpiry: newExpiry,
        // Update refresh token if a new one was provided (not always sent)
        ...(refresh_token && { spotifyRefreshToken: refresh_token }),
      },
    });

    console.log(`Successfully refreshed token for user ${userId}, valid until ${newExpiry.toISOString()}`);

    return access_token;
  } catch (error: any) {
    console.error('Error refreshing Spotify token:', error.response?.data || error.message);
    throw new Error('Failed to refresh Spotify token');
  }
}

/**
 * Gets a valid Spotify access token for a user.
 * 
 * This is a convenience wrapper around refreshSpotifyToken.
 * Use this in all Spotify API route handlers to ensure tokens are valid.
 * 
 * @param userId - The Power Playlist user ID
 * @returns Valid Spotify access token
 */
export async function getValidSpotifyToken(userId: string): Promise<string> {
  return refreshSpotifyToken(userId);
}

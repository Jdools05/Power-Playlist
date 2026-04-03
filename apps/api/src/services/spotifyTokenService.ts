import { prisma } from '../db.js';
import axios from 'axios';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000; // Refresh 5 minutes before expiry

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
}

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

  // Check if token is still valid
  if (user.spotifyTokenExpiry && user.spotifyAccessToken) {
    const now = new Date();
    const expiryWithBuffer = new Date(user.spotifyTokenExpiry.getTime() - TOKEN_EXPIRY_BUFFER_MS);
    
    if (now < expiryWithBuffer) {
      return user.spotifyAccessToken;
    }
  }

  // Token expired or about to expire, refresh it
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Spotify credentials not configured');
  }

  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: user.spotifyRefreshToken,
  });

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

    // Update user with new token
    await prisma.user.update({
      where: { id: userId },
      data: {
        spotifyAccessToken: access_token,
        spotifyTokenExpiry: newExpiry,
        // Update refresh token if a new one was provided
        ...(refresh_token && { spotifyRefreshToken: refresh_token }),
      },
    });

    return access_token;
  } catch (error: any) {
    console.error('Error refreshing Spotify token:', error.response?.data || error.message);
    throw new Error('Failed to refresh Spotify token');
  }
}

export async function getValidSpotifyToken(userId: string): Promise<string> {
  return refreshSpotifyToken(userId);
}

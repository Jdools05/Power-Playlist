import { describe, it, expect } from 'vitest';
import { toSharedUser } from './adapters.js';

describe('toSharedUser', () => {
  it('strips sensitive Spotify OAuth tokens and exposes only spotifyConnected', () => {
    const now = new Date();
    const shared = toSharedUser({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      avatarUrl: null,
      darkMode: true,
      createdAt: now,
      updatedAt: now,
      spotifyUserId: 'spotify-123',
      spotifyAccessToken: 'secret-access-token',
      spotifyRefreshToken: 'secret-refresh-token',
      spotifyTokenExpiry: now,
    });

    expect(shared).toEqual({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      avatarUrl: undefined,
      darkMode: true,
      spotifyConnected: true,
      createdAt: now,
      updatedAt: now,
    });
    expect(shared).not.toHaveProperty('spotifyAccessToken');
    expect(shared).not.toHaveProperty('spotifyRefreshToken');
    expect(shared).not.toHaveProperty('spotifyTokenExpiry');
    expect(shared).not.toHaveProperty('spotifyUserId');
  });
});

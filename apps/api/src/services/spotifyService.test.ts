/**
 * Spotify Service Tests
 * 
 * This file contains service-level tests for the Spotify service.
 * Tests cover:
 * - Track search with pagination
 * - Single track lookup
 * - Saved tracks retrieval
 * - Playlist retrieval
 * - Playlist tracks retrieval
 * - Error handling (401, 403, 404, 429, 5xx)
 * - Retry logic for 429 and 5xx errors
 * 
 * To run these tests, you'll need to set up a test framework like Vitest or Jest.
 * 
 * Setup instructions:
 * 1. Install vitest: npm install --save-dev vitest
 * 2. Add test script to package.json: "test": "vitest"
 * 3. Run: npm test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import * as spotifyService from './spotifyService.js';
import * as spotifyTokenService from './spotifyTokenService.js';

// Mock dependencies (mock db before spotifyTokenService evaluates it)
vi.mock('axios');
vi.mock('../db.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));
vi.mock('./spotifyTokenService.js');

const mockUserId = 'test-user-id';
const mockAccessToken = 'mock-access-token';

describe('Spotify Service', () => {
  beforeEach(() => {
    // Reset mocks before each test
    vi.clearAllMocks();
    
    // Default: getValidSpotifyToken returns a valid token
    vi.mocked(spotifyTokenService.getValidSpotifyToken).mockResolvedValue(mockAccessToken);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('searchTracks', () => {
    it('should search tracks and return normalized data', async () => {
      const mockResponse = {
        data: {
          tracks: {
            items: [
              {
                id: 'track1',
                name: 'Test Track',
                artists: [{ id: 'artist1', name: 'Test Artist' }],
                album: {
                  id: 'album1',
                  name: 'Test Album',
                  images: [{ url: 'http://image.url', height: 640, width: 640 }],
                },
                duration_ms: 180000,
                preview_url: 'http://preview.url',
                uri: 'spotify:track:track1',
                external_urls: { spotify: 'http://spotify.url' },
              },
            ],
            total: 100,
            limit: 20,
            offset: 0,
          },
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      const result = await spotifyService.searchTracks(mockUserId, 'test query', 10, 0);

      expect(result).toEqual({
        tracks: [
          {
            id: 'track1',
            name: 'Test Track',
            artists: ['Test Artist'],
            album: 'Test Album',
            durationMs: 180000,
            durationSeconds: 180,
            previewUrl: 'http://preview.url',
            spotifyUri: 'spotify:track:track1',
            externalUrl: 'http://spotify.url',
            images: [{ url: 'http://image.url', height: 640, width: 640 }],
          },
        ],
        total: 100,
        limit: 20,
        offset: 0,
      });

      expect(axios.get).toHaveBeenCalledWith(
        'https://api.spotify.com/v1/search',
        {
          headers: { Authorization: `Bearer ${mockAccessToken}` },
          params: { q: 'test query', type: 'track', limit: 10, offset: 0 },
        }
      );
    });

    it('should enforce max limit of 10', async () => {
      const mockResponse = {
        data: {
          tracks: { items: [], total: 0, limit: 10, offset: 0 },
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      await spotifyService.searchTracks(mockUserId, 'test', 100, 0);

      expect(axios.get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          params: expect.objectContaining({ limit: 10 }),
        })
      );
    });
  });

  describe('getTrack', () => {
    it('should get single track and return normalized data', async () => {
      const mockResponse = {
        data: {
          id: 'track1',
          name: 'Test Track',
          artists: [{ id: 'artist1', name: 'Test Artist' }],
          album: {
            id: 'album1',
            name: 'Test Album',
            images: [{ url: 'http://image.url', height: 640, width: 640 }],
          },
          duration_ms: 180000,
          preview_url: null,
          uri: 'spotify:track:track1',
          external_urls: { spotify: 'http://spotify.url' },
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      const result = await spotifyService.getTrack(mockUserId, 'track1');

      expect(result).toEqual({
        id: 'track1',
        name: 'Test Track',
        artists: ['Test Artist'],
        album: 'Test Album',
        durationMs: 180000,
        durationSeconds: 180,
        previewUrl: null,
        spotifyUri: 'spotify:track:track1',
        externalUrl: 'http://spotify.url',
        images: [{ url: 'http://image.url', height: 640, width: 640 }],
      });
    });
  });

  describe('getSavedTracks', () => {
    it('should get saved tracks and return normalized data', async () => {
      const mockResponse = {
        data: {
          items: [
            {
              track: {
                id: 'track1',
                name: 'Saved Track',
                artists: [{ id: 'artist1', name: 'Artist' }],
                album: {
                  id: 'album1',
                  name: 'Album',
                  images: [],
                },
                duration_ms: 200000,
                preview_url: 'http://preview.url',
                uri: 'spotify:track:track1',
                external_urls: { spotify: 'http://spotify.url' },
              },
              added_at: '2024-01-01T00:00:00Z',
            },
          ],
          total: 50,
          limit: 20,
          offset: 0,
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      const result = await spotifyService.getSavedTracks(mockUserId, 20, 0);

      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0].name).toBe('Saved Track');
      expect(result.total).toBe(50);
    });
  });

  describe('getUserPlaylists', () => {
    it('should get user playlists and return normalized data', async () => {
      const mockResponse = {
        data: {
          items: [
            {
              id: 'playlist1',
              name: 'My Playlist',
              description: 'Test playlist',
              items: { total: 10 },
              images: [{ url: 'http://image.url', height: 640, width: 640 }],
              uri: 'spotify:playlist:playlist1',
              external_urls: { spotify: 'http://spotify.url' },
            },
          ],
          total: 5,
          limit: 20,
          offset: 0,
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      const result = await spotifyService.getUserPlaylists(mockUserId, 20, 0);

      expect(result.playlists).toHaveLength(1);
      expect(result.playlists[0]).toEqual({
        id: 'playlist1',
        name: 'My Playlist',
        description: 'Test playlist',
        trackCount: 10,
        images: [{ url: 'http://image.url', height: 640, width: 640 }],
        spotifyUri: 'spotify:playlist:playlist1',
        externalUrl: 'http://spotify.url',
      });
    });
  });

  describe('getPlaylistTracks', () => {
    it('should get playlist tracks and return normalized data', async () => {
      const mockResponse = {
        data: {
          items: [
            {
              item: {
                id: 'track1',
                name: 'Playlist Track',
                artists: [{ id: 'artist1', name: 'Artist' }],
                album: {
                  id: 'album1',
                  name: 'Album',
                  images: [],
                },
                duration_ms: 180000,
                preview_url: null,
                uri: 'spotify:track:track1',
                external_urls: { spotify: 'http://spotify.url' },
              },
              added_at: '2024-01-01T00:00:00Z',
            },
          ],
          total: 10,
          limit: 20,
          offset: 0,
        },
      };

      vi.mocked(axios.get).mockResolvedValue(mockResponse);

      const result = await spotifyService.getPlaylistTracks(mockUserId, 'playlist1', 20, 0);

      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0].name).toBe('Playlist Track');
    });
  });

  describe('Error Handling', () => {
    it('should throw user-friendly error for 401 Unauthorized', async () => {
      vi.mocked(axios.get).mockRejectedValue({
        response: { status: 401, data: 'Unauthorized' },
        isAxiosError: true,
      });

      await expect(spotifyService.searchTracks(mockUserId, 'test', 10, 0))
        .rejects.toMatchObject({
          message: 'Spotify authentication failed. Please reconnect your account.',
          statusCode: 401,
        });
    });

    it('should throw user-friendly error for 403 Forbidden', async () => {
      vi.mocked(axios.get).mockRejectedValue({
        response: { status: 403, data: 'Forbidden' },
        isAxiosError: true,
      });

      await expect(spotifyService.getTrack(mockUserId, 'track1'))
        .rejects.toMatchObject({
          message: 'Access to this Spotify resource is forbidden.',
          statusCode: 403,
        });
    });

    it('should throw user-friendly error for 404 Not Found', async () => {
      vi.mocked(axios.get).mockRejectedValue({
        response: { status: 404, data: 'Not Found' },
        isAxiosError: true,
      });

      await expect(spotifyService.getTrack(mockUserId, 'invalid-track'))
        .rejects.toMatchObject({
          message: 'Spotify resource not found.',
          statusCode: 404,
        });
    });

    it('should throw error after max retries for 429 Rate Limit', async () => {
      vi.useFakeTimers();
      try {
        vi.mocked(axios.get).mockRejectedValue({
          response: { status: 429, headers: {}, data: 'Rate Limited' },
          isAxiosError: true,
        });

        const promise = spotifyService.searchTracks(mockUserId, 'test', 10, 0);
        const assertion = expect(promise).rejects.toMatchObject({
          message: 'Spotify rate limit exceeded. Please try again later.',
          statusCode: 429,
        });
        await vi.runAllTimersAsync();
        await assertion;

        // Should retry 3 times + initial call = 4 total calls
        expect(axios.get).toHaveBeenCalledTimes(4);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should throw error after max retries for 5xx Server Error', async () => {
      vi.useFakeTimers();
      try {
        vi.mocked(axios.get).mockRejectedValue({
          response: { status: 503, data: 'Service Unavailable' },
          isAxiosError: true,
        });

        const promise = spotifyService.searchTracks(mockUserId, 'test', 10, 0);
        const assertion = expect(promise).rejects.toMatchObject({
          message: 'Spotify service is temporarily unavailable. Please try again later.',
          statusCode: 502,
        });
        await vi.runAllTimersAsync();
        await assertion;

        // Should retry 3 times + initial call = 4 total calls
        expect(axios.get).toHaveBeenCalledTimes(4);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should extract nested Spotify error messages instead of [object Object]', async () => {
      vi.mocked(axios.get).mockRejectedValue({
        response: { status: 400, data: { error: { message: 'Invalid search query' } } },
        isAxiosError: true,
      });

      await expect(spotifyService.searchTracks(mockUserId, 'test', 10, 0))
        .rejects.toMatchObject({
          message: 'Spotify request failed: Invalid search query',
          statusCode: 400,
        });
    });
  });

  describe('Retry Logic', () => {
    it('should retry on 429 with exponential backoff', async () => {
      vi.useFakeTimers();
      try {
        let callCount = 0;
        vi.mocked(axios.get).mockImplementation(async () => {
          callCount++;
          if (callCount < 3) {
            throw {
              response: { status: 429, headers: {}, data: 'Rate Limited' },
              isAxiosError: true,
            };
          }
          return {
            data: {
              tracks: { items: [], total: 0, limit: 10, offset: 0 },
            },
          };
        });

        const promise = spotifyService.searchTracks(mockUserId, 'test', 10, 0);
        await vi.runAllTimersAsync();
        const result = await promise;

        expect(result.tracks).toHaveLength(0);
        expect(callCount).toBe(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should respect Retry-After header from 429 response', async () => {
      vi.useFakeTimers();
      try {
        vi.mocked(axios.get)
          .mockRejectedValueOnce({
            response: {
              status: 429,
              headers: { 'retry-after': '2' }, // 2 seconds
              data: 'Rate Limited',
            },
            isAxiosError: true,
          })
          .mockResolvedValueOnce({
            data: {
              tracks: { items: [], total: 0, limit: 10, offset: 0 },
            },
          });

        const promise = spotifyService.searchTracks(mockUserId, 'test', 10, 0);
        await vi.runAllTimersAsync();
        const result = await promise;

        expect(result.tracks).toHaveLength(0);
        expect(axios.get).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should retry on 5xx errors with exponential backoff', async () => {
      vi.useFakeTimers();
      try {
        let callCount = 0;
        vi.mocked(axios.get).mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            throw {
              response: { status: 500, data: 'Internal Server Error' },
              isAxiosError: true,
            };
          }
          return {
            data: {
              tracks: { items: [], total: 0, limit: 10, offset: 0 },
            },
          };
        });

        const promise = spotifyService.searchTracks(mockUserId, 'test', 10, 0);
        await vi.runAllTimersAsync();
        const result = await promise;

        expect(result.tracks).toHaveLength(0);
        expect(callCount).toBe(2);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Token Management', () => {
    it('should call getValidSpotifyToken for each request', async () => {
      vi.mocked(axios.get).mockResolvedValue({
        data: {
          tracks: { items: [], total: 0, limit: 20, offset: 0 },
        },
      });

      await spotifyService.searchTracks(mockUserId, 'test', 20, 0);

      expect(spotifyTokenService.getValidSpotifyToken).toHaveBeenCalledWith(mockUserId);
    });

    it('should use the token returned by getValidSpotifyToken', async () => {
      const customToken = 'custom-access-token';
      vi.mocked(spotifyTokenService.getValidSpotifyToken).mockResolvedValue(customToken);
      vi.mocked(axios.get).mockResolvedValue({
        data: {
          tracks: { items: [], total: 0, limit: 20, offset: 0 },
        },
      });

      await spotifyService.searchTracks(mockUserId, 'test', 20, 0);

      expect(axios.get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: { Authorization: `Bearer ${customToken}` },
        })
      );
    });
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('API_BASE_URL', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should use the environment variable if it is set', async () => {
    // Set the environment variable
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com');

    // Dynamically import the config to re-evaluate it
    const { API_BASE_URL } = await import('../../config');

    expect(API_BASE_URL).toBe('https://api.example.com');
  });

  it('should use the default URL if the environment variable is not set', async () => {
    // Unset the environment variable
    vi.stubEnv('VITE_API_BASE_URL', '');

    // Mock window.location
    Object.defineProperty(window, 'location', {
      value: {
        protocol: 'http:',
        hostname: 'localhost',
        port: '5173',
      },
      writable: true,
    });

    // Dynamically import the config to re-evaluate it
    const { API_BASE_URL } = await import('../../config');

    const expectedApiBaseUrl = `http://localhost:5173`;
    expect(API_BASE_URL).toBe(expectedApiBaseUrl);
  });
});

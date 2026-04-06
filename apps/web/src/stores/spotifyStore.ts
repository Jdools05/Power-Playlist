/**
 * Spotify Store
 * 
 * Manages Spotify connection state to avoid redundant API calls.
 * State is checked on app load and updated when connection changes.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as spotifyApi from '../services/spotifyApiClient';

export const useSpotifyStore = defineStore('spotify', () => {
  // State
  const isConnected = ref(false);
  const isChecking = ref(false);
  const lastChecked = ref<Date | null>(null);

  /**
   * Check Spotify connection status from API
   */
  async function checkConnection(): Promise<boolean> {
    isChecking.value = true;
    try {
      isConnected.value = await spotifyApi.isSpotifyConnected();
      lastChecked.value = new Date();
      return isConnected.value;
    } catch (error) {
      console.error('Failed to check Spotify connection:', error);
      isConnected.value = false;
      return false;
    } finally {
      isChecking.value = false;
    }
  }

  /**
   * Update connection state (call after connect/disconnect)
   */
  function setConnected(connected: boolean) {
    isConnected.value = connected;
    lastChecked.value = new Date();
  }

  /**
   * Initiate Spotify OAuth flow
   */
  function connect() {
    spotifyApi.connectSpotify();
    // State will be updated on page return via checkConnection
  }

  /**
   * Disconnect Spotify account
   */
  async function disconnect(): Promise<void> {
    try {
      await spotifyApi.disconnectSpotify();
      setConnected(false);
    } catch (error) {
      console.error('Failed to disconnect Spotify:', error);
      throw error;
    }
  }

  /**
   * Reset state (call on logout)
   */
  function reset() {
    isConnected.value = false;
    lastChecked.value = null;
  }

  return {
    // State
    isConnected,
    isChecking,
    lastChecked,
    
    // Actions
    checkConnection,
    setConnected,
    connect,
    disconnect,
    reset,
  };
});

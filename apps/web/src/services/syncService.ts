/**
 * Sync Service
 * 
 * Manages timestamp-based synchronization between local IndexedDB cache
 * and the API server. Implements explicit conflict resolution based on
 * updatedAt timestamps.
 * 
 * Rules:
 * - API is the source of truth
 * - Web may have newer data
 * - Never blindly overwrite data
 * - All conflict resolution is based on updatedAt timestamps
 */

import { db } from '../db';
import { API_BASE_URL } from '../config';
import type { Playlist, SyncPatch, UpdateResponse, CreatePlaylistInput } from '../types';

export interface SyncResult {
  success: boolean;
  conflicts: Array<{
    patch: SyncPatch<Playlist>;
    serverVersion: Playlist;
  }>;
}

/**
 * Queue a local patch for syncing to the server.
 */
export async function queuePatch(patch: SyncPatch<Playlist>): Promise<void> {
  const existingPatches = await getQueuedPatches(patch.entity, patch.entityId);

  if (existingPatches.length > 0) {
    const existingPatch = existingPatches[0];
    if (existingPatch?.id !== undefined) {
      const mergedPatch = {
        ...existingPatch.patch,
        ...patch.patch,
      };
      
      await db.syncPatches.update(existingPatch.id, {
        patch: mergedPatch,
        updatedAt: new Date(),
      } as any);
    }
  } else {
    await db.syncPatches.add(patch);
  }
}

/**
 * Get all queued patches for a specific entity and ID.
 */
export async function getQueuedPatches(entity: string, entityId: number): Promise<Array<SyncPatch<Playlist> & { id: number }>> {
  return db.syncPatches
    .where('entity')
    .equals(entity)
    .filter(patch => patch.entityId === entityId)
    .toArray() as Promise<Array<SyncPatch<Playlist> & { id: number }>>;
}

/**
 * Remove a patch from the queue after successful sync.
 */
export async function removePatch(patchId: number): Promise<void> {
  await db.syncPatches.delete(patchId);
}

/**
 * Fetch latest playlists from the API.
 */
export async function fetchPlaylistsFromAPI(): Promise<Playlist[]> {
  const response = await fetch(`${API_BASE_URL}/playlists`, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch playlists: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Create a new playlist on the API.
 */
export async function createPlaylistOnAPI(input: CreatePlaylistInput): Promise<Playlist> {
  const response = await fetch(`${API_BASE_URL}/playlists`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to create playlist: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Delete a playlist on the API.
 */
export async function deletePlaylistOnAPI(playlistId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/playlists/${playlistId}`, {
    method: 'DELETE',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Failed to delete playlist: ${response.statusText}`);
  }
}

/**
 * Send a playlist update patch to the API with timestamp-based conflict detection.
 */
export async function sendPlaylistPatch(
  entityId: number,
  patch: Partial<Playlist>,
  updatedAt: Date
): Promise<UpdateResponse<Playlist>> {
  const response = await fetch(`${API_BASE_URL}/playlists/${entityId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      id: entityId,
      patch,
      updatedAt: new Date(updatedAt).toISOString(),
    }),
  });

  if (response.status === 409) {
    const conflictData = await response.json();
    return {
      success: false,
      conflict: conflictData.conflict,
    };
  }

  if (!response.ok) {
    throw new Error(`Failed to update playlist: ${response.statusText}`);
  }

  const result = await response.json();
  return result;
}

/**
 * Sync all queued patches with the server.
 * Returns conflicts that require user resolution.
 */
export async function syncPatches(): Promise<SyncResult> {
  const allPatches = await db.syncPatches.toArray() as Array<SyncPatch<Playlist> & { id: number }>;
  const conflicts: Array<{ patch: SyncPatch<Playlist>; serverVersion: Playlist }> = [];

  for (const queuedPatch of allPatches) {
    try {
      const result = await sendPlaylistPatch(
        queuedPatch.entityId,
        queuedPatch.patch,
        queuedPatch.updatedAt
      );

      if (result.success && result.data) {
        await removePatch(queuedPatch.id!);
        
        await db.playlists.put({
          ...result.data,
          createdAt: new Date(result.data.createdAt),
          updatedAt: new Date(result.data.updatedAt),
        });
      } else if (result.conflict) {
        conflicts.push({
          patch: queuedPatch,
          serverVersion: result.conflict.serverVersion,
        });
      }
    } catch (error) {
      console.error('Failed to sync patch:', error);
      
      if (error instanceof Error && error.message.includes('Not Found')) {
        console.warn(`Playlist ${queuedPatch.entityId} not found on server, removing orphaned patch`);
        await removePatch(queuedPatch.id!);
      }
    }
  }

  return {
    success: conflicts.length === 0,
    conflicts,
  };
}

/**
 * Apply local unsynced patches over server data.
 * This merges server state with local changes on app load.
 */
export async function applyLocalPatches(serverPlaylists: Playlist[]): Promise<Playlist[]> {
  const playlistMap = new Map<number, Playlist>();
  
  for (const playlist of serverPlaylists) {
    playlistMap.set(playlist.id!, {
      ...playlist,
      createdAt: new Date(playlist.createdAt),
      updatedAt: new Date(playlist.updatedAt),
    });
  }

  const patches = await db.syncPatches.toArray() as Array<SyncPatch<Playlist>>;
  
  for (const patch of patches) {
    const playlist = playlistMap.get(patch.entityId);
    if (playlist) {
      const patchTime = new Date(patch.updatedAt).getTime();
      const serverTime = new Date(playlist.updatedAt).getTime();
      
      if (patchTime >= serverTime) {
        playlistMap.set(patch.entityId, {
          ...playlist,
          ...patch.patch,
          updatedAt: patch.updatedAt,
        });
      }
    }
  }

  return Array.from(playlistMap.values());
}

/**
 * Resolve a conflict by choosing to keep the local version.
 * This resends the patch with a new timestamp.
 */
export async function resolveConflictKeepLocal(
  patchId: number
): Promise<void> {
  const patch = await db.syncPatches.get(patchId);
  if (!patch) return;
  
  await db.syncPatches.update(patchId, {
    updatedAt: new Date(),
  } as any);
}

/**
 * Resolve a conflict by accepting the server version.
 * This discards the local patch.
 */
export async function resolveConflictUseServer(
  patchId: number,
  serverVersion: Playlist
): Promise<void> {
  await removePatch(patchId);
  
  if (serverVersion.id) {
    await db.playlists.put({
      ...serverVersion,
      createdAt: new Date(serverVersion.createdAt),
      updatedAt: new Date(serverVersion.updatedAt),
    });
  }
}

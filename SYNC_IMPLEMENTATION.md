# Timestamp-Based Sync Implementation

This document explains the uniform, explicit, timestamp-based sync and merge strategy implemented for playlists.

## Architecture Overview

### Data Flow
```
User Edit → Optimistic Update → Queue Patch → Background Sync → Conflict Resolution (if needed)
```

### Components

1. **API (Source of Truth)**
   - `apps/api/src/routes/playlists.ts` - PATCH endpoint with conflict detection
   - Compares `updatedAt` timestamps
   - Returns 409 on conflict with both versions

2. **Web (Optimistic Editor)**
   - `apps/web/src/services/syncService.ts` - Core sync logic
   - `apps/web/src/stores/playlistsStore.ts` - Store with optimistic updates
   - `apps/web/src/db/index.ts` - IndexedDB with `syncPatches` table
   - `apps/web/src/components/ConflictResolutionModal.vue` - UI for conflicts

3. **Shared Types**
   - `packages/shared/src/index.ts` - `SyncPatch`, `UpdateResponse`, `UpdatePlaylistInput`

## How It Works

### On User Edit (Web)
1. Apply change to local IndexedDB immediately (optimistic update)
2. Update `updatedAt` to current time
3. Queue a `SyncPatch` with: `{ entity, entityId, patch, updatedAt }`
4. Trigger background sync (non-blocking)

### On App Load (Web)
1. Fetch latest playlists from API
2. Load local cache from IndexedDB
3. Apply queued patches over server data
4. Render merged state
5. Attempt to sync queued patches

### On Sync Request (API)
```typescript
// Endpoint: PATCH /api/v1/playlists/:id
{
  id: number,
  patch: Partial<Playlist>,
  updatedAt: Date
}
```

**Algorithm:**
1. Fetch current playlist from database
2. Compare timestamps:
   - If `clientUpdatedAt > serverUpdatedAt`: Apply patch, return 200
   - If `clientUpdatedAt <= serverUpdatedAt`: Return 409 with conflict data

### On Conflict (Web)
1. Display ConflictResolutionModal with:
   - Local version (your changes)
   - Server version (current state)
   - Last updated timestamps
2. User chooses:
   - **Keep My Version**: Update patch timestamp to now, retry sync
   - **Use Server Version**: Discard local patch, accept server data

## Key Files Modified

### API
- `apps/api/src/routes/playlists.ts` - Added PATCH endpoint with timestamp conflict detection

### Web
- `apps/web/src/services/syncService.ts` - NEW: Sync orchestration
- `apps/web/src/stores/playlistsStore.ts` - Added optimistic updates and conflict handling
- `apps/web/src/db/index.ts` - Added `syncPatches` table (v4 migration)
- `apps/web/src/components/ConflictResolutionModal.vue` - NEW: Conflict UI
- `apps/web/src/App.vue` - Trigger sync on load
- `apps/web/src/components/Settings.vue` - Updated sync button behavior

### Shared
- `packages/shared/src/index.ts` - Added `SyncPatch`, `UpdateResponse`, `UpdatePlaylistInput`

## Usage Example

### Creating/Editing a Playlist
```typescript
// In playlistsStore
await updatePlaylist(playlistId, {
  name: 'Updated Name',
  songIds: [1, 2, 3]
});
// ✓ UI updates immediately
// ✓ Patch queued for sync
// ✓ Background sync starts
```

### Handling Conflicts
```typescript
// User sees modal with both versions
// Chooses "Keep My Version"
await resolveConflictKeepLocal(conflictIndex);
// ✓ Patch timestamp updated
// ✓ Sync retried automatically
```

## Testing

### To Test Basic Sync:
1. Login via OAuth
2. Create/edit a playlist
3. Reload the page
4. Verify changes persist

### To Test Conflicts:
1. Open app in two devices/browsers (Device A, Device B)
2. Edit same playlist on Device A, save
3. Edit same playlist on Device B offline
4. Bring Device B online
5. Device B shows conflict modal
6. Choose resolution

## Important Notes

### What's Implemented
✅ Playlists only (songs, tags, classes use old bulk sync)
✅ Optimistic updates
✅ Timestamp-based conflict detection
✅ Explicit user conflict resolution
✅ Persistent patch queue
✅ Automatic sync on load

### What's NOT Done
❌ Songs sync (still uses old bulk endpoint)
❌ Tags sync (still uses old bulk endpoint)
❌ Classes sync (still uses old bulk endpoint)
❌ Choreographies sync (still uses old bulk endpoint)
❌ Background periodic sync
❌ Network retry with exponential backoff
❌ Offline indicator in UI

### Authentication Requirement
- Must be logged in via OAuth for sync to work
- Unauthenticated users only have local storage
- "Sync Now" button in Settings requires authentication

## Error You Encountered

**Problem:** 401 Unauthorized when clicking "Sync Now" button

**Root Cause:** The old sync button sends data to `/api/v1/sync` which requires authentication. You weren't logged in.

**Solution:** 
1. Login first via Settings → "Login with Google"
2. OR: Just create playlists - they sync automatically on app load
3. The new playlist sync doesn't need the manual "Sync Now" button

**Why the Button Still Exists:**
The "Sync Now" button is for syncing OTHER entities (songs, tags, classes) that still use the old bulk sync endpoint. Playlists sync automatically now.

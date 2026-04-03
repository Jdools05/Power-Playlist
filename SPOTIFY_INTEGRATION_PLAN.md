# Spotify API Integration Plan

## Overview
This plan details the complete integration of Spotify's Web API into the Power Playlist application. The integration will enable users to authenticate with Spotify, search for tracks, import song metadata, and potentially control playback during exercise classes.

---

## Phase 1: Setup & Authentication

### Step 1.1: Register Spotify Application
**Why:** Before using Spotify's API, you must register your application with Spotify to obtain OAuth credentials.

- [ ] Visit [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
- [ ] Create a new app
- [ ] Note the `Client ID` and `Client Secret`
- [ ] Configure Redirect URIs:
  - Development: `http://localhost:3000/api/v1/auth/spotify/callback`
  - Production: `https://yourdomain.com/api/v1/auth/spotify/callback`
- [ ] Request necessary scopes (initial list):
  - `user-read-email` - Read user's email
  - `user-library-read` - Read saved tracks
  - `playlist-read-private` - Read private playlists
  - `user-read-playback-state` - Read playback state (optional for future)
  - `user-modify-playback-state` - Control playback (optional for future)

### Step 1.2: Install Dependencies
**Why:** We need OAuth2 client libraries and Spotify SDK to interact with the API securely.

- [ ] Install backend dependencies:
  ```bash
  cd apps/api
  npm install axios
  ```
- [ ] Install frontend dependencies (if using Spotify Web Playback SDK later):
  ```bash
  cd apps/web
  npm install @types/spotify-web-playback-sdk
  ```

### Step 1.3: Configure Environment Variables
**Why:** Secure credential storage prevents hardcoding sensitive data and allows different configs per environment.

- [ ] Add to `.env` file:
  ```env
  SPOTIFY_CLIENT_ID="your_spotify_client_id"
  SPOTIFY_CLIENT_SECRET="your_spotify_client_secret"
  SPOTIFY_REDIRECT_URI="http://localhost:3000/api/v1/auth/spotify/callback"
  ```
- [ ] Add to `.env.production` for production deployment
- [ ] Update `README.md` to document the new environment variables

### Step 1.4: Update Prisma Schema
**Why:** Store Spotify-specific user data (tokens, refresh tokens, Spotify user ID) for API requests.

- [ ] Add fields to `User` model in `apps/api/prisma/schema.prisma`:
  ```prisma
  model User {
    id                  String   @id
    name                String
    email               String   @unique
    avatarUrl           String?
    darkMode            Boolean?
    createdAt           DateTime @default(now())
    updatedAt           DateTime @updatedAt
    
    // Spotify OAuth fields
    spotifyUserId       String?  @unique
    spotifyAccessToken  String?  @db.Text
    spotifyRefreshToken String?  @db.Text
    spotifyTokenExpiry  DateTime?
    
    playlists           Playlist[]
    songs               Song[]
    classes             ExerciseClass[]
    tags                Tag[]
  }
  ```
- [ ] Create migration: `npx prisma migrate dev --name add_spotify_auth`
- [ ] Generate Prisma client: `npx prisma generate`

**Why these fields:**
- `spotifyUserId`: Links our user to their Spotify account
- `spotifyAccessToken`: Short-lived token (1 hour) for API requests
- `spotifyRefreshToken`: Long-lived token to get new access tokens
- `spotifyTokenExpiry`: Track when to refresh the access token

---

## Phase 2: Backend OAuth Flow

### Step 2.1: Create Spotify Auth Route
**Why:** Implement the OAuth2 Authorization Code Flow to securely obtain user consent and access tokens.

- [ ] Create `apps/api/src/routes/spotify.ts`
- [ ] Implement `/api/v1/auth/spotify/login` endpoint:
  - Redirect user to Spotify authorization URL
  - Include required scopes and state parameter for CSRF protection
  - Example flow:
    ```
    User clicks "Connect Spotify" → Redirects to Spotify login → 
    User approves → Spotify redirects back with code → Exchange code for tokens
    ```

### Step 2.2: Implement OAuth Callback Handler
**Why:** Handle Spotify's redirect after user authorization and exchange the authorization code for tokens.

- [ ] Implement `/api/v1/auth/spotify/callback` endpoint:
  - Verify state parameter (CSRF protection)
  - Exchange authorization code for access token and refresh token
  - Fetch Spotify user profile (`GET https://api.spotify.com/v1/me`)
  - Upsert user in database with Spotify tokens
  - Set session cookie to maintain login state
  - Redirect to frontend with success/error state

**Why this approach:** The Authorization Code Flow is the most secure OAuth method for server-side apps, keeping client secrets on the backend.

### Step 2.3: Create Token Refresh Mechanism
**Why:** Access tokens expire after 1 hour; automatic refresh ensures uninterrupted API access.

- [ ] Create `apps/api/src/services/spotifyTokenService.ts`
- [ ] Implement `refreshSpotifyToken(userId)` function:
  - Check if token is expired or will expire soon (within 5 minutes)
  - If needed, use refresh token to get new access token
  - Update user record with new token and expiry
  - Return valid access token
- [ ] Create middleware `ensureSpotifyToken` to auto-refresh before API calls

**Why middleware:** Transparently handles token refresh so route handlers don't need to worry about expiration.

### Step 2.4: Implement Token Storage Security
**Why:** Access tokens are sensitive; encryption at rest prevents theft if database is compromised.

- [ ] Consider encrypting tokens before storing (optional but recommended):
  - Install `npm install crypto`
  - Create encryption utility using Node's crypto module
  - Encrypt before saving, decrypt before using
- [ ] Alternative: Use `@db.Text` type (already in schema) to store long tokens
- [ ] Ensure database connection uses SSL in production

---

## Phase 3: Spotify API Integration

### Step 3.1: Create Spotify Service Layer
**Why:** Centralize all Spotify API calls in one service for maintainability and reusability.

- [ ] Create `apps/api/src/services/spotifyService.ts`
- [ ] Implement base request handler:
  - Accept userId to automatically fetch/refresh token
  - Set authorization header
  - Handle rate limiting (Spotify limits: 180 requests/min globally)
  - Implement retry logic for 429 (Too Many Requests) responses
  - Handle common errors (401 Unauthorized, 403 Forbidden, 404 Not Found)

**Why this structure:** Abstracting API calls makes it easy to add caching, logging, and error handling in one place.

### Step 3.2: Implement Track Search
**Why:** Allow users to search Spotify's catalog and import songs into playlists.

- [ ] Implement `searchTracks(userId, query, options)`:
  - Calls `GET https://api.spotify.com/v1/search?type=track&q={query}`
  - Parameters: `limit`, `offset`, `market` (optional)
  - Returns simplified track data:
    ```typescript
    {
      id: string,
      name: string,
      artists: string[],
      album: string,
      durationMs: number,
      previewUrl: string | null,
      spotifyUri: string,
      images: { url: string, width: number, height: number }[]
    }
    ```
- [ ] Create API endpoint: `GET /api/v1/spotify/search/tracks?q={query}&limit=20`

**Why search is critical:** Users shouldn't manually enter song metadata; search provides accurate, rich data from Spotify's catalog.

### Step 3.3: Implement Track Details Retrieval
**Why:** Fetch detailed information for a specific track when importing to a playlist.

- [ ] Implement `getTrack(userId, trackId)`:
  - Calls `GET https://api.spotify.com/v1/tracks/{id}`
  - Returns full track details including audio features
- [ ] Create API endpoint: `GET /api/v1/spotify/tracks/:id`

### Step 3.4: Implement Audio Features Retrieval (Optional)
**Why:** Audio features (tempo, energy, danceability) can help auto-categorize songs for exercise classes.

- [ ] Implement `getAudioFeatures(userId, trackId)`:
  - Calls `GET https://api.spotify.com/v1/audio-features/{id}`
  - Returns: tempo (BPM), energy, danceability, valence, loudness, etc.
- [ ] Create API endpoint: `GET /api/v1/spotify/audio-features/:id`
- [ ] Consider auto-tagging songs based on features:
  - High energy + fast tempo → "HIIT" or "Cardio"
  - Slow tempo + low energy → "Cool Down"

**Why audio features:** Enables intelligent song recommendations and auto-playlist generation for specific workout types.

### Step 3.5: Implement User's Saved Tracks
**Why:** Allow users to quickly import their own Spotify library into Power Playlist.

- [ ] Implement `getSavedTracks(userId, options)`:
  - Calls `GET https://api.spotify.com/v1/me/tracks`
  - Supports pagination (limit 50 per request)
  - Returns user's liked songs
- [ ] Create API endpoint: `GET /api/v1/spotify/me/tracks?limit=50&offset=0`

### Step 3.6: Implement User's Playlists
**Why:** Enable bulk import of existing Spotify playlists into Power Playlist for class planning.

- [ ] Implement `getUserPlaylists(userId)`:
  - Calls `GET https://api.spotify.com/v1/me/playlists`
  - Returns list of user's playlists
- [ ] Implement `getPlaylistTracks(userId, playlistId)`:
  - Calls `GET https://api.spotify.com/v1/playlists/{id}/tracks`
  - Returns tracks in a specific playlist
- [ ] Create API endpoints:
  - `GET /api/v1/spotify/me/playlists`
  - `GET /api/v1/spotify/playlists/:id/tracks`

---

## Phase 4: Frontend Integration

### Step 4.1: Update Shared Types
**Why:** Maintain type safety across frontend and backend by defining Spotify-specific interfaces.

- [ ] Add to `packages/shared/src/index.ts`:
  ```typescript
  export interface SpotifyTrack {
    id: string;
    name: string;
    artists: string[];
    album: string;
    durationMs: number;
    durationSeconds: number; // Computed for compatibility
    previewUrl: string | null;
    spotifyUri: string;
    images: SpotifyImage[];
  }
  
  export interface SpotifyImage {
    url: string;
    width: number;
    height: number;
  }
  
  export interface SpotifySearchResult {
    tracks: SpotifyTrack[];
    total: number;
    limit: number;
    offset: number;
  }
  
  export interface SpotifyPlaylist {
    id: string;
    name: string;
    description: string | null;
    trackCount: number;
    images: SpotifyImage[];
    spotifyUri: string;
  }
  
  // Add to User interface
  export interface User {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string;
    darkMode?: boolean;
    spotifyConnected?: boolean; // Indicates if Spotify is linked
    createdAt: Date;
    updatedAt: Date;
  }
  ```

### Step 4.2: Create Spotify API Client
**Why:** Centralize frontend API calls to the backend Spotify endpoints.

- [ ] Create `apps/web/src/services/spotifyApiClient.ts`
- [ ] Implement methods:
  - `initiateSpotifyLogin()` - Redirect to OAuth flow
  - `searchTracks(query, limit)` - Search Spotify catalog
  - `getTrack(trackId)` - Get track details
  - `getAudioFeatures(trackId)` - Get audio features
  - `getSavedTracks(limit, offset)` - Get user's liked songs
  - `getUserPlaylists()` - Get user's playlists
  - `getPlaylistTracks(playlistId)` - Get tracks from playlist
- [ ] Handle authentication errors (401) by prompting to reconnect Spotify

### Step 4.3: Create Spotify Connection UI
**Why:** Users need a clear interface to connect and manage their Spotify account.

- [ ] Update `apps/web/src/components/Settings.vue`:
  - Add "Connect with Spotify" button (if not connected)
  - Display Spotify connection status (if connected)
  - Add "Disconnect Spotify" button
  - Show last token refresh time (optional)
- [ ] Style button with Spotify brand colors (#1DB954 green)
- [ ] Display user's Spotify username after connection

**Why prominent placement:** Spotify integration is a key feature; make it easily discoverable.

### Step 4.4: Create Spotify Search Component
**Why:** Provide an intuitive search interface for finding and importing Spotify tracks.

- [ ] Create `apps/web/src/components/SpotifySearch.vue`:
  - Search input with debounce (wait 300ms after typing)
  - Display search results with:
    - Album artwork thumbnail
    - Track name
    - Artist names
    - Duration
    - Preview playback (if available)
    - "Add to Song Library" button
  - Pagination controls for browsing results
  - Loading states and error handling
- [ ] Implement result selection to import track to `Song` model

**Why debounce:** Reduces API calls while typing, improving performance and staying within rate limits.

### Step 4.5: Implement Song Import from Spotify
**Why:** Convert Spotify track data into Power Playlist's Song format for offline storage.

- [ ] Update `apps/web/src/stores/songsStore.ts`:
  - Add action `importFromSpotify(spotifyTrack)`:
    ```typescript
    async importFromSpotify(track: SpotifyTrack) {
      const song: CreateSongInput = {
        name: `${track.name} - ${track.artists.join(', ')}`,
        durationSeconds: Math.round(track.durationMs / 1000),
        spotifyId: track.id,
        classIds: [],
        tagIds: [],
        userId: currentUser.id
      };
      await this.createSong(song);
    }
    ```
  - Prevent duplicate imports (check if `spotifyId` already exists)
  - Show confirmation toast after import

**Why store locally:** Enables offline functionality; user can use imported songs even without internet.

### Step 4.6: Implement Bulk Playlist Import
**Why:** Save time by importing entire Spotify playlists at once instead of track-by-track.

- [ ] Create `apps/web/src/components/SpotifyPlaylistImport.vue`:
  - Display user's Spotify playlists
  - Preview tracks in selected playlist
  - "Import All" button to bulk import tracks
  - Progress indicator during import (e.g., "Importing 25/50 songs...")
  - Option to import as new Power Playlist or just songs
- [ ] Handle rate limiting during bulk imports (batch requests)
- [ ] Skip tracks that already exist in library

**Why bulk import:** Users may have 50+ song playlists; manual import would be tedious.

### Step 4.7: Add Spotify Integration to Song Creation
**Why:** Seamlessly integrate Spotify search into the existing song creation workflow.

- [ ] Update song creation form/modal:
  - Add "Search Spotify" button/tab
  - Display Spotify search component inline
  - Pre-fill form fields when selecting Spotify track
  - Allow manual editing after selection
  - Show Spotify metadata (preview player, album art) in form

---

## Phase 5: Enhanced Features

### Step 5.1: Implement Preview Playback
**Why:** Let users preview songs before importing to ensure they're selecting the right track.

- [ ] Use Spotify's 30-second preview URLs:
  - Create audio player component
  - Play preview directly from `track.previewUrl`
  - Add play/pause controls to search results
  - Note: Not all tracks have previews; handle gracefully

**Why preview matters:** Many songs have similar names; audio preview confirms correct selection.

### Step 5.2: Cache Spotify Data Locally
**Why:** Improve performance and reduce API calls by caching frequently accessed data.

- [ ] Add `spotifyCache` table to Dexie (IndexedDB):
  ```typescript
  spotifyCache: '&key, data, expiresAt'
  ```
- [ ] Cache search results for 1 hour
- [ ] Cache track details for 24 hours
- [ ] Invalidate cache on user logout or manual refresh

**Why caching:** Spotify rate limits are strict (180 req/min); caching reduces load and improves UX.

### Step 5.3: Implement Auto-Tagging Based on Audio Features
**Why:** Automatically categorize songs to save instructors time organizing their library.

- [ ] Fetch audio features when importing track
- [ ] Create tagging rules:
  - `tempo > 140 BPM` → Tag as "High Energy"
  - `energy > 0.8` → Tag as "Intense"
  - `danceability > 0.7` → Tag as "Dance"
  - `tempo < 100 BPM` → Tag as "Cool Down"
- [ ] Add tags automatically but allow user to edit
- [ ] Store audio features in Song model (optional):
  ```prisma
  model Song {
    // ... existing fields
    tempo          Float?
    energy         Float?
    danceability   Float?
  }
  ```

**Why auto-tagging:** Saves time and helps discover songs suitable for specific class segments.

### Step 5.4: Display Spotify Metadata in Song Views
**Why:** Enrich song displays with album artwork and Spotify links for better visual experience.

- [ ] Update song list/card components:
  - Display album artwork from Spotify
  - Add "Open in Spotify" link (using `spotify:track:{id}` URI)
  - Show artist names prominently
  - Badge to indicate "Imported from Spotify"
- [ ] Fallback to default placeholder if no Spotify data

### Step 5.5: Implement Spotify Playback Control (Optional)
**Why:** Allow Power Playlist to control Spotify playback during live classes (future feature).

- [ ] Integrate Spotify Web Playback SDK:
  - Request additional scopes: `streaming`, `user-modify-playback-state`
  - Create playback controller component
  - Initialize Spotify Player in frontend
  - Play songs directly from Power Playlist interface
- [ ] Add playback controls to playlist view:
  - Play/Pause, Next/Previous
  - Volume control
  - Playback progress bar
- [ ] Sync playback state across devices

**Why playback control:** Transforms Power Playlist into a complete class management tool, eliminating need to switch between apps.

**Note:** This requires Spotify Premium subscription for users.

---

## Phase 6: Error Handling & Polish

### Step 6.1: Implement Comprehensive Error Handling
**Why:** Spotify API can fail for many reasons; graceful handling ensures good UX.

- [ ] Handle common error scenarios:
  - **401 Unauthorized**: Token expired → Auto-refresh or prompt re-authentication
  - **403 Forbidden**: Insufficient scopes → Display error, prompt reconnection
  - **404 Not Found**: Track/playlist deleted → Show appropriate message
  - **429 Too Many Requests**: Rate limited → Queue requests, show retry countdown
  - **500 Server Error**: Spotify down → Display maintenance message, retry later
  - **Network Error**: No internet → Use cached data, enable offline mode
- [ ] Display user-friendly error messages (avoid technical jargon)
- [ ] Log errors to monitoring service (optional: Sentry, LogRocket)

### Step 6.2: Add Loading States
**Why:** API calls can take time; visual feedback prevents user confusion.

- [ ] Add loading spinners/skeletons for:
  - Spotify search results
  - Playlist import progress
  - Track detail fetching
  - Preview audio loading
- [ ] Show estimated time for long operations (bulk imports)
- [ ] Allow cancellation of long-running operations

### Step 6.3: Implement Rate Limit Handling
**Why:** Spotify enforces strict rate limits; exceeding them causes 429 errors.

- [ ] Implement request queuing in spotifyService:
  - Track request count per minute
  - If approaching limit (e.g., 170/180), queue new requests
  - Process queue after rate limit window resets
- [ ] Display "Slow down" message if user triggers limit
- [ ] Prioritize critical requests (auth) over non-critical (search)

### Step 6.4: Add Spotify Disconnection
**Why:** Users should be able to revoke Spotify access for privacy/security.

- [ ] Create disconnect endpoint: `POST /api/v1/auth/spotify/disconnect`
  - Clear Spotify tokens from user record
  - Keep imported songs (but mark as disconnected)
  - Remove Spotify-specific session data
- [ ] Add disconnect button in Settings
- [ ] Prompt confirmation before disconnecting
- [ ] Handle post-disconnect state (disable Spotify features)

### Step 6.5: Handle Token Revocation
**Why:** Users may revoke access from Spotify's side; detect and handle gracefully.

- [ ] Detect revocation on API calls (401 with specific error)
- [ ] Clear invalid tokens from database
- [ ] Prompt user to reconnect
- [ ] Preserve imported songs even if token revoked

---

## Phase 7: Testing & Documentation

### Step 7.1: Write Unit Tests
**Why:** Ensure each component works correctly in isolation.

- [ ] Test spotifyService methods:
  - Mock Spotify API responses
  - Test token refresh logic
  - Test error handling for each endpoint
- [ ] Test spotifyTokenService:
  - Mock database calls
  - Test expiry detection
  - Test refresh flow
- [ ] Target coverage: 80%+ for Spotify-related code

### Step 7.2: Write Integration Tests
**Why:** Verify end-to-end flows work correctly together.

- [ ] Test OAuth flow:
  - Mock Spotify authorization
  - Verify token storage
  - Verify session creation
- [ ] Test search-to-import flow:
  - Search tracks
  - Select track
  - Import to song library
  - Verify song in database and IndexedDB
- [ ] Test playlist import flow

### Step 7.3: Test Rate Limiting
**Why:** Ensure app handles rate limits gracefully under load.

- [ ] Simulate rapid requests (e.g., bulk import 100 songs)
- [ ] Verify queuing mechanism works
- [ ] Verify no 429 errors escape to user
- [ ] Test queue processing after limit reset

### Step 7.4: Update Documentation
**Why:** Help future developers and users understand Spotify integration.

- [ ] Update `README.md`:
  - Add Spotify setup instructions
  - Document new environment variables
  - Add screenshots of Spotify features
- [ ] Create `SPOTIFY_INTEGRATION.md` (architecture doc):
  - Document OAuth flow diagram
  - Document API rate limits
  - Document token refresh mechanism
  - Document error handling strategy
- [ ] Add JSDoc comments to all Spotify-related functions
- [ ] Update API documentation (if using Swagger/OpenAPI)

### Step 7.5: Create User Guide
**Why:** Help users understand how to use Spotify features.

- [ ] Write user-facing documentation:
  - How to connect Spotify
  - How to search and import tracks
  - How to import playlists
  - Troubleshooting common issues (e.g., "Why can't I play songs?")
- [ ] Add tooltips/help text in UI
- [ ] Consider in-app onboarding flow for first-time Spotify users

---

## Phase 8: Deployment & Monitoring

### Step 8.1: Configure Production Environment
**Why:** Production requires different settings than development (HTTPS, secure cookies, etc.).

- [ ] Set production environment variables:
  - `SPOTIFY_REDIRECT_URI` → Production callback URL
  - Ensure `VITE_IS_PRODUCTION=true`
- [ ] Enable HTTPS for OAuth (required by Spotify)
- [ ] Configure CORS for production domain
- [ ] Test OAuth flow in production environment

### Step 8.2: Implement Logging
**Why:** Track Spotify API usage and errors for debugging and monitoring.

- [ ] Log Spotify API calls:
  - Endpoint, timestamp, user ID, response status
  - Rate limit headers (X-RateLimit-Remaining)
- [ ] Log OAuth events:
  - Login, token refresh, disconnection
- [ ] Log errors with context:
  - User ID, endpoint, error message, stack trace
- [ ] Use structured logging (JSON format for parsing)

### Step 8.3: Set Up Monitoring
**Why:** Proactively detect issues before users report them.

- [ ] Monitor key metrics:
  - Spotify API response times
  - Token refresh success rate
  - 401/403/429 error rates
  - OAuth conversion rate (started vs. completed)
- [ ] Set up alerts:
  - Alert if 429 rate limit errors spike
  - Alert if token refresh failures > 5%
  - Alert if OAuth failure rate > 10%
- [ ] Dashboard with Spotify integration health

### Step 8.4: Plan for Spotify API Changes
**Why:** Spotify occasionally updates their API; stay informed to avoid breaking changes.

- [ ] Subscribe to Spotify developer newsletter
- [ ] Monitor Spotify API changelog
- [ ] Version API calls (if Spotify supports versioning)
- [ ] Plan quarterly reviews of integration health
- [ ] Implement feature flags to disable Spotify if issues arise

---

## Phase 9: Optional Advanced Features

### Step 9.1: Spotify Playlist Sync
**Why:** Keep Power Playlists in sync with Spotify playlists for seamless updates.

- [ ] Add "Sync with Spotify" option to playlists
- [ ] Periodically check for playlist changes
- [ ] Update local playlist if Spotify version changes
- [ ] Notify user of conflicts (local changes vs. Spotify changes)

### Step 9.2: Collaborative Playlists
**Why:** Allow multiple instructors to build playlists together via Spotify.

- [ ] Import collaborative Spotify playlists
- [ ] Track contributors
- [ ] Sync changes from all contributors

### Step 9.3: Personalized Recommendations
**Why:** Help instructors discover new songs based on their existing playlists.

- [ ] Use Spotify Recommendations API:
  - `GET https://api.spotify.com/v1/recommendations`
  - Seed with existing playlist tracks
- [ ] Suggest songs based on audio features
- [ ] "Discover Weekly" style suggestions for workout music

### Step 9.4: Export to Spotify
**Why:** Allow reverse flow—create Spotify playlists from Power Playlists.

- [ ] Implement `createSpotifyPlaylist(name, trackIds)`:
  - `POST https://api.spotify.com/v1/users/{user_id}/playlists`
  - `POST https://api.spotify.com/v1/playlists/{id}/tracks`
- [ ] Add "Export to Spotify" button in playlist view
- [ ] Require additional scope: `playlist-modify-public` or `playlist-modify-private`

### Step 9.5: Offline Mode Enhancement
**Why:** Ensure Spotify-imported songs work offline (metadata only, no playback without Premium).

- [ ] Cache track metadata aggressively
- [ ] Display "Spotify offline" badge
- [ ] Allow playlist creation/editing offline
- [ ] Sync changes when back online

---

## Success Metrics

### Technical Metrics
- [ ] OAuth flow success rate > 95%
- [ ] Token refresh success rate > 99%
- [ ] API response time < 500ms (p95)
- [ ] Zero unhandled 429 rate limit errors
- [ ] Test coverage > 80% for Spotify code

### User Metrics
- [ ] % of users connecting Spotify > 60%
- [ ] Average songs imported per user > 10
- [ ] Search-to-import conversion rate > 50%
- [ ] User satisfaction with Spotify features > 4/5

---

## Timeline Estimate

- **Phase 1** (Setup & Auth): 2-3 days
- **Phase 2** (Backend OAuth): 3-4 days
- **Phase 3** (API Integration): 4-5 days
- **Phase 4** (Frontend Integration): 5-7 days
- **Phase 5** (Enhanced Features): 4-5 days
- **Phase 6** (Error Handling): 2-3 days
- **Phase 7** (Testing & Docs): 3-4 days
- **Phase 8** (Deployment): 2-3 days
- **Phase 9** (Advanced Features): Optional, 5-10 days

**Total Core Integration**: ~3-4 weeks
**With Advanced Features**: ~4-6 weeks

---

## Notes

### Why Spotify Integration Matters
1. **Accuracy**: Eliminates manual metadata entry errors
2. **Discovery**: Access to 100M+ songs for finding perfect workout tracks
3. **Convenience**: Import existing playlists instead of rebuilding
4. **Richness**: Album art, audio features, previews enhance UX
5. **Playback**: (Optional) Control playback directly from Power Playlist

### Architectural Decisions

**Why OAuth2 on Backend (not frontend-only)?**
- Keeps client secret secure
- Enables server-side token refresh
- Allows API calls on behalf of user without frontend
- Required for accessing some protected Spotify endpoints

**Why Store Tokens in Database?**
- Persist across sessions and devices
- Enable background sync/refresh
- Support server-side operations (e.g., scheduled playlist updates)

**Why Separate Spotify Service Layer?**
- Single source of truth for API interactions
- Centralized error handling and retry logic
- Easy to add caching, logging, monitoring
- Testable in isolation

**Why IndexedDB Cache?**
- Works offline (PWA requirement)
- Fast local queries (no network latency)
- Reduces Spotify API load (stay under rate limits)
- Improves perceived performance

### Security Considerations
- Never expose client secret in frontend code
- Encrypt tokens at rest (optional but recommended)
- Use HTTPS in production (required for OAuth)
- Implement CSRF protection (state parameter)
- Validate redirect URIs
- Set short token expiry (1 hour standard)
- Regularly rotate client secrets
- Monitor for suspicious API usage patterns

### Future Considerations
- Consider Spotify Web Playback SDK for in-app playback
- Explore Spotify Canvas (video loops) for visual appeal
- Investigate Spotify Podcasts API for instructor content
- Consider multi-provider support (Apple Music, YouTube Music)

---

## Checklist Summary

**Total Steps**: 85+ checkboxes across 9 phases

Start with Phase 1 (foundation) and progress sequentially. Each phase builds on the previous, so avoid skipping ahead. Mark checkboxes as you complete each step, and reference this document as your source of truth throughout implementation.

Good luck with your Spotify integration! 🎵

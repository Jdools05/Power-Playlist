# Power Playlist - Monorepo

An offline-first playlist manager for exercise classes, built as a modern TypeScript monorepo.

## 🏗️ Architecture

This is a monorepo containing:

```
power-playlist/
├─ apps/
│  ├─ web/        # Vue 3 + TypeScript + Vite PWA (offline-first frontend)
│  └─ api/        # Fastify backend (Node.js + TypeScript)
│
├─ packages/
│  └─ shared/     # Shared TypeScript types and schemas
│
├─ package.json   # Root workspace configuration
└─ README.md      # This file
```

### Apps

**`apps/web`** - Frontend PWA
- Vue 3 + TypeScript + Vite
- Pinia for state management
- Dexie.js for offline storage (IndexedDB)
- vite-plugin-pwa for Progressive Web App features
- Fully functional offline-first playlist manager

**`apps/api`** - Backend API
- Fastify framework
- TypeScript + Prisma (PostgreSQL)
- Google OAuth session authentication + Spotify OAuth & Web API integration
- Health check endpoint at `/health` (internal probe)

### Packages

**`packages/shared`** - Shared types
- Core domain models: `Playlist`, `Song`, `Choreography`, `ExerciseClass`, `Tag`
- Used by both frontend and backend to ensure type safety across the stack

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18
- npm >= 9

### Installation

Install all dependencies for the monorepo:

```bash
npm install
```

This will install dependencies for all workspaces (apps and packages).

## 📦 Running the Applications

## ⚙️ Environment Variables

This project uses environment variables for configuration. Create a `.env` file in the **root directory** of the project (`/Power-Playlist/.env`) with the following variables:

```
DATABASE_URL="<your_database_connection_string>"
GOOGLE_CLIENT_ID="<your_google_oauth_client_id>"
GOOGLE_CLIENT_SECRET="<your_google_oauth_client_secret>"
VITE_API_BASE_URL="<your_api_base_url_including_port_and_path_e.g._http://localhost:3000/api>"
VITE_FRONTEND_BASE_URL="<your_frontend_base_url_including_port_e.g._http://localhost:5173>"
SESSION_SECRET="<a_long_random_string_for_session_encryption>"
VITE_IS_PRODUCTION=false

# Spotify OAuth Configuration (Optional - for Spotify integration)
SPOTIFY_CLIENT_ID="<your_spotify_client_id>"
SPOTIFY_CLIENT_SECRET="<your_spotify_client_secret>"
SPOTIFY_REDIRECT_URI="<your_api_base_url>/auth/spotify/callback"
```

### Variable Explanations:

*   **`DATABASE_URL`**: Connection string for your PostgreSQL database. (e.g., `postgresql://user:password@host:port/database`).
*   **`GOOGLE_CLIENT_ID`**: Your Google OAuth 2.0 Client ID. Obtain this from the Google Cloud Console.
*   **`GOOGLE_CLIENT_SECRET`**: Your Google OAuth 2.0 Client Secret. Obtain this from the Google Cloud Console.
*   **`VITE_API_BASE_URL`**: The base URL for your backend API. This should include the protocol, hostname, port, and any base path (e.g., `http://localhost:3000/api`). This variable is used by both the frontend and backend.
*   **`VITE_FRONTEND_BASE_URL`**: The base URL for your frontend application. This includes the protocol, hostname, and port (e.g., `http://localhost:5173`). The backend uses this for redirection after OAuth.
*   **`SESSION_SECRET`**: A strong, random string used to encrypt session cookies. **Crucial for security in production.**
*   **`VITE_IS_PRODUCTION`**: A boolean flag (`true` or `false`) to indicate the environment.
    *   Set to `true` for production deployments. This enables secure cookie settings (HTTPS only) and other production-specific behaviors.
    *   Set to `false` for development. This allows cookies to work over HTTP and adjusts other settings for development convenience.
*   **`SPOTIFY_CLIENT_ID`**: (Optional) Your Spotify application Client ID from the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
*   **`SPOTIFY_CLIENT_SECRET`**: (Optional) Your Spotify application Client Secret.
*   **`SPOTIFY_REDIRECT_URI`**: (Optional) The OAuth callback URL for Spotify (e.g., `http://localhost:3000/api/auth/spotify/callback`). Must match the redirect URI configured in your Spotify app settings.

#### Setting up Spotify Integration

To enable Spotify features:

1. Visit the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Create a new app or use an existing one
3. Note your Client ID and Client Secret
4. Add the redirect URI to your app settings:
   - Development: `http://localhost:3000/api/auth/spotify/callback`
   - Production: `https://yourdomain.com/api/auth/spotify/callback`
5. Add the credentials to your `.env` file
6. Restart the API server

**Note:** For frontend (Vite) to access environment variables, they must be prefixed with `VITE_`. For the backend (Fastify), variables are directly accessible via `process.env`. The backend is configured to read the `.env` file from the project root.

### 📦 Running the Applications

### Web App (Frontend)

Start the development server for the frontend:

```bash
npm run dev:web
```

The web app will be available at `http://localhost:5173` (default Vite port).

Alternatively, you can run from the web app directory:

```bash
cd apps/web
npm run dev
```

### API (Backend)

Start the development server for the backend:

```bash
npm run dev:api
```

The API will be available at `http://localhost:3000` (or the port specified in `PORT` env var).

Test the health endpoint:

```bash
curl http://localhost:3000/health
```

Alternatively, you can run from the API directory:

```bash
cd apps/api
npm run dev
```

## 🏗️ Building

### Build All

Build all apps and packages:

```bash
npm run build
```

This will:
1. Build the shared types package
2. Build the web app
3. Build the API

### Build Individual Apps

```bash
npm run build:shared  # Build shared types
npm run build:web     # Build web app
npm run build:api     # Build API
```

## 📝 Shared Types

The `packages/shared` package contains TypeScript interfaces that are used by both the frontend and backend:

- **`Playlist`** - A collection of songs for an exercise routine
- **`Song`** - A music track with metadata (duration, Spotify ID, etc.)
- **`Choreography`** - A routine/choreography for a song
- **`ExerciseClass`** - Exercise class type (e.g., "Zumba", "HIIT")
- **`Tag`** - User-defined labels for categorizing songs

### Using Shared Types

In the web app:
```typescript
import type { Playlist, Song } from '@power-playlist/shared';
```

In the API:
```typescript
import type { Playlist, Song } from '@power-playlist/shared';
```

The types are automatically synchronized across the monorepo thanks to npm workspaces.

## 🔧 Development Workflow

### Making Changes to Shared Types

1. Edit files in `packages/shared/src/`
2. The changes are immediately available to both apps (via workspace linking)
3. Rebuild if needed: `npm run build:shared`

### Working on the Web App

The web app maintains its offline-first functionality:
- All data is stored in IndexedDB via Dexie.js
- Works fully offline after initial load
- Service worker handles caching

### Working on the API

The API handles:
- Google OAuth session authentication and user preferences (`/api/me`, `/api/me/preferences`)
- PostgreSQL persistence via Prisma for songs, playlists, classes, tags, and users
- Offline-to-online sync (`/api/sync`, `/api/data`) with user-scoped ID remapping
- Spotify OAuth, token refresh/revocation cleanup, track search, playlist import, and playlist export (`/api/auth/spotify*`, `/api/spotify/*`)

## 🧪 Testing & CI

Run unit tests for the web app and API:

```bash
npx --workspace=@power-playlist/web vitest run
npm run test --workspace=@power-playlist/api
```

GitHub Actions (`.github/workflows/ci.yml`) builds all packages and runs both test suites on pushes and pull requests to `main` and `develop`.

## 🎯 Backlog / Future Enhancements

- Collaborative playlist scenarios
- Personalized Spotify recommendations
- Offline audio-feature metadata enhancements
- Shared validation schemas (Zod or similar)

## 📄 License

Private project - not licensed for public use.

## __ TODO
- [x] Figure out why loging out then refreshing causes the user to be logged back in:   
    - Likely to do with the cookie not being deleted properly.

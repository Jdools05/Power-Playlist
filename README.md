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
- TypeScript
- Health check endpoint at `/health`
- Ready for Spotify integration and future features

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

The API is minimal and extensible:
- Fastify for fast HTTP server
- Ready for Spotify OAuth integration
- No database yet (will be added when needed)

## 🎯 Future Enhancements

- Spotify OAuth integration in the API
- Database for persisting user data server-side
- Real-time sync between frontend and backend
- User authentication
- Shared validation schemas (Zod or similar)

## 📄 License

Private project - not licensed for public use.

## __ TODO
- [x] Figure out why loging out then refreshing causes the user to be logged back in:   
    - Likely to do with the cookie not being deleted properly.

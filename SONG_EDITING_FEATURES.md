# Song Editing & Tag Management Features

## Overview
This update adds comprehensive song editing capabilities and a flexible tag system to the Power Playlist application.

## New Features

### 1. Song Library Page
- View all songs in your library in a clean, organized list
- Songs are sorted alphabetically by name
- Each song displays:
  - Song name
  - Duration
  - Associated exercise classes
  - Applied tags
- Quick access to edit and delete songs
- Empty state with helpful prompts for new users

### 2. Song Editing
- Full edit capabilities for all song properties:
  - Name
  - Duration (minutes and seconds)
  - Spotify Track ID
  - Exercise classes
  - Tags
- User-friendly form with the same interface as adding songs
- Changes are saved to IndexedDB for offline persistence

### 3. Tag Management System
- Create custom tags to categorize your songs
- Each tag can have:
  - Name (e.g., "High Energy", "Warm-up", "Cool Down")
  - Color (8 preset colors to choose from)
- Tags are displayed with their colors throughout the app
- Edit and delete tags as needed
- Tags are preserved when assigned to songs

### 4. Global Navigation Header
- Persistent navigation bar at the top of every page
- Three main sections:
  - **Playlists** - Manage your workout playlists
  - **Song Library** - View and edit all songs
  - **Tags** - Create and manage tags
- Badge counters show total playlists and songs
- Active section is highlighted for easy orientation

## Technical Implementation

### Database Schema Changes
- Added `tags` table to store user-defined tags
- Updated `songs` table with `tagIds` field (multi-entry index)
- Database version upgraded from 1 to 2 with automatic migration
- Existing songs are automatically migrated to include empty `tagIds` array

### New Components
1. **AppHeader.vue** - Global navigation header
2. **SongLibrary.vue** - Song library listing
3. **SongEdit.vue** - Song editing form
4. **TagManager.vue** - Tag creation and management

### New Store
- **tagsStore.ts** - Pinia store for tag CRUD operations

### Updated Components
- **App.vue** - Integrated new navigation and views
- **SongForm.vue** - Added tag selection support

## User Workflow

### Adding a Song with Tags
1. Navigate to "Song Library" from the header
2. Click "+ Add Song"
3. Fill in song details
4. Select exercise classes
5. Select tags (or create new ones first via Tags section)
6. Save the song

### Editing a Song
1. Navigate to "Song Library"
2. Click the edit icon (✏️) on any song
3. Modify any field
4. Add or remove tags
5. Save changes

### Managing Tags
1. Navigate to "Tags" from the header
2. Click "+ New Tag" to create a tag
3. Choose a name and color
4. Edit or delete existing tags as needed
5. Tags can be applied to songs from the song edit/add forms

## Benefits
- **Better Organization**: Tags provide flexible categorization beyond exercise classes
- **Easy Maintenance**: Edit song details anytime without recreating them
- **Improved Navigation**: Global header makes it easy to switch between sections
- **User-Friendly**: Intuitive interface with clear visual feedback
- **Offline-First**: All features work offline with IndexedDB persistence

## Future Enhancements
- Filter songs by tags in the library
- Bulk edit capabilities
- Tag-based playlist creation
- Import/export functionality
- Tag statistics and insights

## Recent UI Improvements (v1.1)

### Color Scheme Fixes
- **Light Theme**: Changed from dark theme to light theme throughout the app
- **Visible Inputs**: All input fields now have explicit white backgrounds and dark text
- **Better Contrast**: Improved readability with proper color contrast ratios
- **Consistent Styling**: Chips, buttons, and form elements use consistent, accessible colors

### Navigation Improvements
- **Full Navigation (Home Page)**: The main playlists page shows the full navigation header with title, tagline, and large navigation buttons
- **Compact Navigation (Secondary Pages)**: All other pages (song library, tags, forms, etc.) use a streamlined compact navigation bar that:
  - Takes up less vertical space
  - Shows page context with smaller nav buttons
  - Keeps badge counters visible
  - Maintains easy navigation between sections
- **Responsive Design**: Both navigation styles adapt well to mobile devices

### Benefits
- **More Screen Real Estate**: Compact nav on secondary pages gives more room for content
- **Better Visibility**: Light theme with explicit colors ensures all UI elements are clearly visible
- **Improved UX**: Navigation adapts to context - prominent on home, subtle elsewhere
- **Accessibility**: Better color contrast and readable text throughout

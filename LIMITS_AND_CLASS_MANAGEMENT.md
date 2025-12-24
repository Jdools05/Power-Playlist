# Storage Limits & Exercise Class Management

## Overview
This update adds configurable exercise class management and implements storage limits to prevent excessive resource usage.

## New Features

### 1. Exercise Class Management
- **Full CRUD Operations**: Create, read, update, and delete exercise classes
- **User-Configurable**: No longer limited to predefined classes
- **Editable Properties**:
  - Class name (e.g., "Zumba", "HIIT", "Yoga")
  - Description (optional)
- **Navigation**: Accessible via the "💪 Classes" section in the navigation
- **Real-time Updates**: Changes immediately reflect in song forms

### 2. Storage Limits
To prevent excessive resource usage and ensure reasonable storage per user, the following limits are enforced:

| Resource | Limit | Description |
|----------|-------|-------------|
| Songs | 500 | Maximum songs in library |
| Playlists | 100 | Maximum playlists |
| Tags | 50 | Maximum custom tags |
| Exercise Classes | 30 | Maximum exercise class types |
| Choreographies per Song | 10 | Maximum choreographies for a single song |
| Songs per Playlist | 100 | Maximum songs in a single playlist |

### 3. Limit Enforcement
- **Pre-emptive Validation**: Limits are checked before creating new entities
- **User-Friendly Messages**: Clear error messages explain why an action was blocked
- **Visual Indicators**: Current count shown in class manager (e.g., "5 / 30 classes")
- **Graceful Degradation**: Add buttons are disabled when limits are reached

## Implementation Details

### New Files
1. **src/constants.ts** - Centralized limits and error messages
2. **src/components/ExerciseClassManager.vue** - Class management UI

### Updated Files
All store files now import and enforce limits:
- **classesStore.ts** - Max 30 classes
- **tagsStore.ts** - Max 50 tags
- **songsStore.ts** - Max 500 songs, max 10 choreographies per song
- **playlistsStore.ts** - Max 100 playlists, max 100 songs per playlist

### Navigation Updates
- **AppHeader.vue** - Added "Classes" navigation button
- **CompactNav.vue** - Added compact "Classes" nav link
- **App.vue** - Added class management routing

## User Workflow

### Managing Exercise Classes
1. Navigate to "💪 Classes" from the navigation
2. See all existing classes with descriptions
3. Click "+ New Exercise Class" to create
4. Edit or delete existing classes as needed
5. Classes are immediately available in song forms

### When Limits Are Reached
When attempting to add an entity beyond the limit:
1. An error message appears explaining the limit
2. The add button may be disabled
3. User must delete existing entities before adding new ones
4. Data integrity is maintained - no partial saves

## Benefits

### For Users
- **Flexibility**: Create custom exercise classes that match your workout style
- **Organization**: Better categorization with configurable classes
- **Predictable**: Clear limits prevent unexpected storage issues

### For System
- **Resource Management**: Prevents runaway storage usage
- **Performance**: Keeps queries fast with reasonable data sizes
- **Scalability**: Consistent resource usage per user

## Default Exercise Classes
The app still initializes with 5 default classes for new users:
- Zumba - Latin-inspired dance fitness
- HIIT - High-Intensity Interval Training
- Yoga - Mind-body practice with poses
- Strength - Weight and resistance training
- Cardio - Cardiovascular endurance exercises

Users can edit or delete these defaults and create their own.

## Storage Estimates
With maximum limits:
- 500 songs × ~500 bytes = ~250 KB
- 100 playlists × ~200 bytes = ~20 KB
- 50 tags × ~100 bytes = ~5 KB
- 30 classes × ~200 bytes = ~6 KB
- Choreographies × ~300 bytes = ~1.5 MB max

**Total maximum storage per user**: ~2 MB (well within IndexedDB limits)

## Future Enhancements
- User-configurable limits (premium feature)
- Bulk operations with limit awareness
- Usage statistics dashboard
- Export/import with limit validation
- Warning at 80% of limit capacity

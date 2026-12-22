<script setup lang="ts">
export type IconName =
  | 'playlists'
  | 'music'
  | 'tag'
  | 'classes'
  | 'settings'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'clock'
  | 'grip'
  | 'arrow-left'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'search'
  | 'check'
  | 'x'
  | 'refresh'
  | 'download'
  | 'alert'
  | 'sun'
  | 'moon'
  | 'spotify'
  | 'dumbbell'
  | 'layers'
  | 'sliderson'
  | 'offline'
  | 'brand';

withDefaults(
  defineProps<{
    name: IconName;
    size?: number;
  }>(),
  {
    size: 18,
  }
);
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.85"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- Custom Power Playlist mark: clean equalizer/cue bars -->
    <template v-if="name === 'brand'">
      <rect x="3" y="11" width="3.5" height="9" rx="1" fill="currentColor" stroke="none" />
      <rect x="8.5" y="5" width="3.5" height="15" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="9" width="3.5" height="11" rx="1" fill="currentColor" stroke="none" />
      <path d="M19.5 13.5v6.5" stroke-width="2.5" />
    </template>

    <template v-else-if="name === 'playlists'">
      <path d="M4 6h16" />
      <path d="M4 12h10" />
      <path d="M4 18h7" />
      <path d="M18 11v7.5a2.5 2.5 0 1 1-2-2.45" />
    </template>

    <template v-else-if="name === 'music'">
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </template>

    <template v-else-if="name === 'tag'">
      <path d="M12.5 3.5H5a1.5 1.5 0 0 0-1.5 1.5v7.5a1.5 1.5 0 0 0 .44 1.06l6.5 6.5a1.5 1.5 0 0 0 2.12 0l7.5-7.5a1.5 1.5 0 0 0 0-2.12l-6.5-6.5a1.5 1.5 0 0 0-1.06-.44Z" />
      <circle cx="8" cy="8" r="1.25" fill="currentColor" stroke="none" />
    </template>

    <template v-else-if="name === 'classes' || name === 'dumbbell'">
      <path d="M6.5 6.5v11" />
      <path d="M17.5 6.5v11" />
      <path d="M3.5 9v6" />
      <path d="M20.5 9v6" />
      <path d="M6.5 12h11" />
    </template>

    <template v-else-if="name === 'settings'">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </template>

    <template v-else-if="name === 'plus'">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </template>

    <template v-else-if="name === 'edit'">
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </template>

    <template v-else-if="name === 'trash'">
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </template>

    <template v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </template>

    <template v-else-if="name === 'grip'">
      <circle cx="9" cy="6" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.25" fill="currentColor" stroke="none" />
    </template>

    <template v-else-if="name === 'arrow-left'">
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </template>

    <template v-else-if="name === 'chevron-down'">
      <path d="M6 9l6 6 6-6" />
    </template>

    <template v-else-if="name === 'chevron-left'">
      <path d="M15 18l-6-6 6-6" />
    </template>

    <template v-else-if="name === 'chevron-right'">
      <path d="M9 18l6-6-6-6" />
    </template>

    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4.2-4.2" />
    </template>

    <template v-else-if="name === 'check'">
      <path d="M20 6L9 17l-5-5" />
    </template>

    <template v-else-if="name === 'x'">
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </template>

    <template v-else-if="name === 'refresh'">
      <path d="M21 12a9 9 0 0 1-15.36 6.36L3 16" />
      <path d="M3 12a9 9 0 0 1 15.36-6.36L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M3 21v-5h5" />
    </template>

    <template v-else-if="name === 'download'">
      <path d="M12 4v12" />
      <path d="M7 11l5 5 5-5" />
      <path d="M5 20h14" />
    </template>

    <template v-else-if="name === 'alert'">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none" />
    </template>

    <template v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="M4.93 4.93l1.41 1.41" />
      <path d="M17.66 17.66l1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="M6.34 17.66l-1.41 1.41" />
      <path d="M19.07 4.93l-1.41 1.41" />
    </template>

    <template v-else-if="name === 'moon'">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </template>

    <template v-else-if="name === 'spotify'">
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 9.8c3-0.9 6.5-0.7 9.2 0.7" />
      <path d="M8.3 13c2.4-0.7 5.2-0.5 7.4 0.6" />
      <path d="M9 16c1.9-0.5 4-0.4 5.7 0.5" />
    </template>

    <template v-else-if="name === 'layers'">
      <path d="M12 3l9 4.5-9 4.5-9-4.5Z" />
      <path d="M3 12.5l9 4.5 9-4.5" />
      <path d="M3 17l9 4.5 9-4.5" />
    </template>

    <template v-else-if="name === 'sliderson'">
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
      <circle cx="9" cy="6" r="2" fill="var(--color-surface)" />
      <circle cx="15" cy="12" r="2" fill="var(--color-surface)" />
      <circle cx="10" cy="18" r="2" fill="var(--color-surface)" />
    </template>

    <template v-else-if="name === 'offline'">
      <path d="M4 12a11 11 0 0 1 16 0" />
      <path d="M7.5 15.5a6 6 0 0 1 9 0" />
      <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
    </template>
  </svg>
</template>

<style scoped>
.app-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>

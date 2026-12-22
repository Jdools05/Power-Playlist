<!--
  ConflictResolutionModal.vue

  Displays sync conflicts and lets the user keep local changes or accept the server version.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { usePlaylistsStore } from '../stores';
import AppIcon from './AppIcon.vue';

const playlistsStore = usePlaylistsStore();

const hasConflicts = computed(() => playlistsStore.conflicts.length > 0);
const isResolving = ref(false);

function formatDate(date: Date): string {
  return new Date(date).toLocaleString();
}

async function keepLocal(index: number) {
  if (isResolving.value) return;
  isResolving.value = true;
  try {
    await playlistsStore.resolveConflictKeepLocal(index);
  } finally {
    isResolving.value = false;
  }
}

async function useServer(index: number) {
  if (isResolving.value) return;
  isResolving.value = true;
  try {
    await playlistsStore.resolveConflictUseServer(index);
  } finally {
    isResolving.value = false;
  }
}

function getDisplayValue(obj: any): string {
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj)) return `${obj.length} items`;
  if (typeof obj === 'object') return JSON.stringify(obj, null, 2);
  return String(obj);
}
</script>

<template>
  <div v-if="hasConflicts" class="conflict-overlay" role="dialog" aria-modal="true">
    <div class="conflict-modal">
      <div class="conflict-header">
        <AppIcon name="alert" :size="20" class="conflict-icon" />
        <div>
          <h2>Sync conflicts detected</h2>
          <p class="conflict-description">
            Choose which version to keep for each conflicting playlist.
          </p>
        </div>
      </div>

      <div
        v-for="(conflict, index) in playlistsStore.conflicts"
        :key="index"
        class="conflict-item"
      >
        <h3>{{ conflict.serverVersion.name }}</h3>

        <div class="conflict-versions">
          <div class="version">
            <h4>Local version</h4>
            <p class="version-time tabular">
              Updated {{ formatDate(conflict.patch.updatedAt) }}
            </p>
            <ul class="changes-list">
              <li v-for="(value, key) in conflict.patch.patch" :key="key">
                <strong>{{ key }}:</strong> {{ getDisplayValue(value) }}
              </li>
            </ul>
          </div>

          <div class="version">
            <h4>Server version</h4>
            <p class="version-time tabular">
              Updated {{ formatDate(conflict.serverVersion.updatedAt) }}
            </p>
            <dl class="server-data">
              <div>
                <dt>Name</dt>
                <dd>{{ conflict.serverVersion.name }}</dd>
              </div>
              <div v-if="conflict.serverVersion.description">
                <dt>Description</dt>
                <dd>{{ conflict.serverVersion.description }}</dd>
              </div>
              <div>
                <dt>Songs</dt>
                <dd class="tabular">{{ conflict.serverVersion.songIds.length }} songs</dd>
              </div>
            </dl>
          </div>
        </div>

        <div class="conflict-actions">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="isResolving"
            @click="keepLocal(index)"
          >
            {{ isResolving ? 'Resolving...' : 'Keep local version' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isResolving"
            @click="useServer(index)"
          >
            {{ isResolving ? 'Resolving...' : 'Use server version' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.conflict-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(17, 18, 20, 0.65);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1300;
  padding: 1rem;
}

.conflict-modal {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 1.5rem;
  max-width: 720px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-overlay);
}

.conflict-header {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--color-border);
}

.conflict-icon {
  color: var(--color-warning);
  margin-top: 0.15rem;
}

.conflict-header h2 {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--color-heading);
}

.conflict-description {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--color-text-light);
}

.conflict-item {
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
}

.conflict-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.conflict-item h3 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-heading);
  margin-bottom: 0.75rem;
}

.conflict-versions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  margin-bottom: 1rem;
}

@media (max-width: 640px) {
  .conflict-versions {
    grid-template-columns: 1fr;
  }
}

.version h4 {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-heading);
  margin-bottom: 0.2rem;
}

.version-time {
  margin: 0 0 0.65rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.changes-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.85rem;
  color: var(--color-text);
}

.changes-list li {
  margin: 0.25rem 0;
  word-break: break-word;
}

.server-data {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
}

.server-data div {
  display: flex;
  gap: 0.5rem;
}

.server-data dt {
  font-weight: 600;
  color: var(--color-text-light);
}

.server-data dd {
  margin: 0;
  color: var(--color-text);
}

.conflict-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>

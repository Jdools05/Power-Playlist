<!--
  ConflictResolutionModal.vue
  
  Displays sync conflicts and allows user to choose:
  - Keep my version (resend with new timestamp)
  - Use server version (discard local changes)
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { usePlaylistsStore } from '../stores';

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
  if (Array.isArray(obj)) return `[${obj.length} items]`;
  if (typeof obj === 'object') return JSON.stringify(obj, null, 2);
  return String(obj);
}
</script>

<template>
  <div v-if="hasConflicts" class="conflict-overlay">
    <div class="conflict-modal">
      <h2>⚠️ Sync Conflicts Detected</h2>
      <p class="conflict-description">
        Your local changes conflict with the server version. Choose how to resolve each conflict:
      </p>

      <div v-for="(conflict, index) in playlistsStore.conflicts" :key="index" class="conflict-item">
        <h3>Playlist: {{ conflict.serverVersion.name }}</h3>
        
        <div class="conflict-versions">
          <div class="version local-version">
            <h4>Your Local Version</h4>
            <div class="version-details">
              <p><strong>Last Updated:</strong> {{ formatDate(conflict.patch.updatedAt) }}</p>
              <div class="changes">
                <strong>Changes:</strong>
                <ul>
                  <li v-for="(value, key) in conflict.patch.patch" :key="key">
                    <strong>{{ key }}:</strong> {{ getDisplayValue(value) }}
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div class="version server-version">
            <h4>Server Version</h4>
            <div class="version-details">
              <p><strong>Last Updated:</strong> {{ formatDate(conflict.serverVersion.updatedAt) }}</p>
              <div class="server-data">
                <p><strong>Name:</strong> {{ conflict.serverVersion.name }}</p>
                <p v-if="conflict.serverVersion.description">
                  <strong>Description:</strong> {{ conflict.serverVersion.description }}
                </p>
                <p><strong>Songs:</strong> {{ conflict.serverVersion.songIds.length }} songs</p>
              </div>
            </div>
          </div>
        </div>

        <div class="conflict-actions">
          <button 
            class="btn btn-local" 
            @click="keepLocal(index)"
            :disabled="isResolving"
          >
            {{ isResolving ? 'Resolving...' : 'Keep My Version' }}
          </button>
          <button 
            class="btn btn-server" 
            @click="useServer(index)"
            :disabled="isResolving"
          >
            {{ isResolving ? 'Resolving...' : 'Use Server Version' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.conflict-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.conflict-modal {
  background: var(--color-bg);
  border-radius: 12px;
  padding: 2rem;
  max-width: 800px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.conflict-modal h2 {
  margin: 0 0 0.5rem;
  color: var(--color-warning);
}

.conflict-description {
  color: var(--color-text-light);
  margin-bottom: 2rem;
}

.conflict-item {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.conflict-item h3 {
  margin: 0 0 1rem;
  color: var(--color-primary);
}

.conflict-versions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

@media (max-width: 640px) {
  .conflict-versions {
    grid-template-columns: 1fr;
  }
}

.version {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
}

.local-version {
  background: rgba(59, 130, 246, 0.05);
  border-color: var(--color-primary);
}

.server-version {
  background: rgba(34, 197, 94, 0.05);
  border-color: var(--color-success);
}

.version h4 {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.version-details {
  font-size: 0.9rem;
}

.version-details p {
  margin: 0.5rem 0;
}

.changes ul, .server-data {
  margin: 0.5rem 0;
  padding-left: 1.25rem;
}

.changes li {
  margin: 0.25rem 0;
  word-break: break-word;
}

.conflict-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:disabled {
  background-color: var(--color-background-mute);
  color: var(--color-text-light);
  cursor: not-allowed;
  opacity: 0.6;
}

.btn-local {
  background: var(--color-primary);
  color: white;
}

.btn-local:not(:disabled):hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

.btn-server {
  background: var(--color-success);
  color: white;
}

.btn-server:not(:disabled):hover {
  background: var(--color-success-hover);
  transform: translateY(-1px);
}
</style>

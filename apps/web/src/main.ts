/**
 * Main entry point for Power Playlist PWA.
 * 
 * Sets up Vue 3 with Pinia for state management and
 * initializes the Dexie.js database for offline storage.
 */

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import './style.css';
import App from './App.vue';
import { initializeDatabase } from './db';
import { useThemeStore } from './stores'; // Import from barrel file
import router from './router';

// Create Vue app instance
const app = createApp(App);

// Install Pinia for state management
const pinia = createPinia();
app.use(pinia);

// Install Vue Router
app.use(router);

// Initialize theme immediately after Pinia is installed
const themeStore = useThemeStore();
themeStore.initializeTheme();

// Initialize database and mount app
initializeDatabase()
  .then(() => {
    app.mount('#app');
    console.log('Power Playlist initialized successfully');
  })
  .catch((error) => {
    console.error('Failed to initialize database:', error);
    // Mount app anyway to show error state
    app.mount('#app');
  });

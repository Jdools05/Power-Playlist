import { defineStore } from 'pinia';
import { db } from '../db';

export const useThemeStore = defineStore('theme', {
  state: () => ({
    isDarkMode: false, // Initial value, will be updated in initializeTheme
  }),
  actions: {
    async toggleDarkMode() {
      this.applyTheme();
      await db.settings.put({ key: 'theme', value: this.isDarkMode ? 'dark' : 'light' });
    },
    applyTheme() {
      if (this.isDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    },
    async initializeTheme() {
      const themeSetting = await db.settings.get('theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      
      if (themeSetting) {
        this.isDarkMode = themeSetting.value === 'dark';
      } else {
        // If no setting is in the DB, use the browser's preference
        this.isDarkMode = prefersDark;
        // Save the initial theme to the DB
        await db.settings.put({ key: 'theme', value: this.isDarkMode ? 'dark' : 'light' });
      }
      
      this.applyTheme();
    }
  },
});

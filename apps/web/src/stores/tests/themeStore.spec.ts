
import { setActivePinia, createPinia } from 'pinia';
import { useThemeStore } from '../themeStore';
import { db } from '../../db';
import { beforeEach, describe, it, expect, vi } from 'vitest';

// Mock Dexie
vi.mock('../../db', () => ({
  db: {
    settings: {
      get: vi.fn(),
      put: vi.fn(),
    },
  },
}));

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

describe('Theme Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('initializes with browser preference if no setting exists (light mode)', async () => {
    (window.matchMedia as vi.Mock).mockImplementation((query: string) => ({ matches: false }));
    (db.settings.get as vi.Mock).mockResolvedValue(undefined);
    
    const themeStore = useThemeStore();
    await themeStore.initializeTheme();

    expect(themeStore.isDarkMode).toBe(false);
    expect(db.settings.put).toHaveBeenCalledWith({ key: 'theme', value: 'light' });
  });

  it('initializes with browser preference if no setting exists (dark mode)', async () => {
    (window.matchMedia as vi.Mock).mockImplementation((query: string) => ({ matches: true }));
    (db.settings.get as vi.Mock).mockResolvedValue(undefined);

    const themeStore = useThemeStore();
    await themeStore.initializeTheme();

    expect(themeStore.isDarkMode).toBe(true);
    expect(db.settings.put).toHaveBeenCalledWith({ key: 'theme', value: 'dark' });
  });

  it('initializes from database setting (dark mode)', async () => {
    (db.settings.get as vi.Mock).mockResolvedValue({ key: 'theme', value: 'dark' });

    const themeStore = useThemeStore();
    await themeStore.initializeTheme();

    expect(themeStore.isDarkMode).toBe(true);
  });

  it('initializes from database setting (light mode)', async () => {
    (db.settings.get as vi.Mock).mockResolvedValue({ key: 'theme', value: 'light' });

    const themeStore = useThemeStore();
    await themeStore.initializeTheme();

    expect(themeStore.isDarkMode).toBe(false);
  });

  it('toggles dark mode and saves to database', async () => {
    const themeStore = useThemeStore();
    
    // Simulate v-model changing it to true (dark mode)
    themeStore.isDarkMode = true; 
    await themeStore.toggleDarkMode();
    expect(themeStore.isDarkMode).toBe(true);
    expect(db.settings.put).toHaveBeenCalledWith({ key: 'theme', value: 'dark' });

    // Simulate v-model changing it to false (light mode)
    themeStore.isDarkMode = false; 
    await themeStore.toggleDarkMode();
    expect(themeStore.isDarkMode).toBe(false);
    expect(db.settings.put).toHaveBeenCalledWith({ key: 'theme', value: 'light' });
  });

  it('applies the theme class to the document element', async () => {
    const themeStore = useThemeStore();

    themeStore.isDarkMode = true;
    themeStore.applyTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    themeStore.isDarkMode = false;
    themeStore.applyTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

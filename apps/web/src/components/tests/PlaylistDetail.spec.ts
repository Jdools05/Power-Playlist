import { mount } from '@vue/test-utils';
import { createPinia, type Pinia } from 'pinia';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import PlaylistDetail from '../PlaylistDetail.vue';
import { usePlaylistsStore } from '../../stores/playlistsStore';
import { useSongsStore } from '../../stores/songsStore';
import { useClassesStore } from '../../stores/classesStore';
import { useTagsStore } from '../../stores/tagsStore';
import type { Playlist } from '../../types';

vi.mock('../../db');
import { resetMockDb } from '../../db/__mocks__';

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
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

describe('PlaylistDetail.vue', () => {
  let pinia: Pinia;

  const mockPlaylist: Playlist = {
    id: 1,
    name: 'My Playlist',
    description: 'A test playlist',
    songIds: [101, 102, 103, 104],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockSongs = [
    { id: 101, name: 'Song 1', durationSeconds: 180, classIds: [1], tagIds: [1, 2] },
    { id: 102, name: 'Song 2', durationSeconds: 200, classIds: [1], tagIds: [2, 3] },
    { id: 103, name: 'Song 3', durationSeconds: 220, classIds: [2], tagIds: [1, 3, 4] },
    { id: 104, name: 'Song 4', durationSeconds: 240, classIds: [1], tagIds: [2, 5] },
  ];

  const mockClasses = [
    { id: 1, name: 'Cardio' },
    { id: 2, name: 'Strength' },
  ];

  const mockTags = [
    { id: 1, name: 'Warm-up', color: '#ff0000' },
    { id: 2, name: 'High-Intensity', color: '#00ff00' },
    { id: 3, name: 'Cool-down', color: '#0000ff' },
    { id: 4, name: 'Choreography', color: '#ffff00' },
    { id: 5, name: 'Cycle', color: '#ff00ff' },
  ];

  beforeEach(() => {
    pinia = createPinia();
    resetMockDb(); 

    const songsStore = useSongsStore(pinia);
    songsStore.songs = mockSongs as any;

    const playlistsStore = usePlaylistsStore(pinia);
    playlistsStore.playlists = [mockPlaylist];
    vi.spyOn(playlistsStore, 'reorderPlaylistSongs');

    const classesStore = useClassesStore(pinia);
    classesStore.classes = mockClasses as any;

    const tagsStore = useTagsStore(pinia);
    tagsStore.tags = mockTags as any;
  });

  it('renders playlist details and songs', () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find('h2').text()).toBe('My Playlist');
    const songs = wrapper.findAll('.song-item');
    expect(songs.length).toBe(4);
    expect(songs[0].text()).toContain('Song 1');
  });

  it('renders stats in collapsible section on small screens', async () => {
    (window.matchMedia as any).mockImplementation(query => ({
      matches: false, // Small screen
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    await wrapper.vm.$nextTick();

    expect(wrapper.find('.playlist-stats-container').exists()).toBe(true);
    expect(wrapper.find('.stats-wide').exists()).toBe(false);
    expect(wrapper.find('details').exists()).toBe(true);
  });

  it('renders stats in header on wide screens', async () => {
    (window.matchMedia as any).mockImplementation(query => ({
      matches: true, // Wide screen
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });
    
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.playlist-stats-container').exists()).toBe(false);
    expect(wrapper.find('.stats-wide').exists()).toBe(true);
  });

  it('correctly calculates and displays playlist stats', async () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    // Check majority class
    expect(wrapper.vm.playlistStats.majorityClass).toBe('Cardio');

    // Check tag usage
    const tagUsage = wrapper.vm.playlistStats.tagUsage;
    expect(tagUsage.length).toBe(5);
    expect(tagUsage[0].name).toBe('High-Intensity');
    expect(tagUsage[0].count).toBe(3);
    expect(tagUsage[1].name).toBe('Warm-up');
    expect(tagUsage[1].count).toBe(2);
    expect(tagUsage[2].name).toBe('Cool-down');
    expect(tagUsage[2].count).toBe(2);
  });
});
import { mount } from '@vue/test-utils';
import { createPinia, type Pinia } from 'pinia';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import PlaylistDetail from '../PlaylistDetail.vue';
import { usePlaylistsStore } from '../../stores/playlistsStore';
import { useSongsStore } from '../../stores/songsStore';
import type { Playlist } from '../../types';

vi.mock('../../db');
import { resetMockDb } from '../../db/__mocks__';

describe('PlaylistDetail.vue', () => {
  let pinia: Pinia;

  const mockPlaylist: Playlist = {
    id: 1,
    name: 'My Playlist',
    description: 'A test playlist',
    songIds: [101, 102, 103],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockSongs = [
    { id: 101, name: 'Song 1', durationSeconds: 180, classIds: [] },
    { id: 102, name: 'Song 2', durationSeconds: 200, classIds: [] },
    { id: 103, name: 'Song 3', durationSeconds: 220, classIds: [] },
  ];

  beforeEach(() => {
    pinia = createPinia();
    resetMockDb(); // Reset the mock DB for each test

    const songsStore = useSongsStore(pinia);
    songsStore.songs = mockSongs as any;

    const playlistsStore = usePlaylistsStore(pinia);
    playlistsStore.playlists = [mockPlaylist];
    vi.spyOn(playlistsStore, 'reorderPlaylistSongs');
  });

  it('renders playlist details and songs', () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find('h2').text()).toBe('My Playlist');
    const songs = wrapper.findAll('.song-item');
    expect(songs.length).toBe(3);
    expect(songs[0].text()).toContain('Song 1');
  });

  it('selects and deselects a song', async () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    const songItem = wrapper.find('.song-item');
    await songItem.trigger('click');
    expect(wrapper.vm.selectedSongs).toContain(101);

    await songItem.trigger('click');
    expect(wrapper.vm.selectedSongs).not.toContain(101);
  });

  it('selects and deselects all songs', async () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    const selectAllCheckbox = wrapper.find('#select-all');
    await selectAllCheckbox.setValue(true);
    expect(wrapper.vm.selectedSongs).toEqual([101, 102, 103]);

    await selectAllCheckbox.setValue(false);
    expect(wrapper.vm.selectedSongs).toEqual([]);
  });

  it('snaps selected songs to the top', async () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    await wrapper.findAll('.song-item').filter(w => w.text().includes('Song 3'))[0].trigger('click');
    await wrapper.findAll('.song-item').filter(w => w.text().includes('Song 2'))[0].trigger('click');

    const snapButton = wrapper.find('button.btn-primary');
    await snapButton.trigger('click');
    await wrapper.vm.$nextTick(); // Wait for the component to update after async operations
    await new Promise(resolve => setTimeout(resolve, 50)); // Small delay to allow Vue to re-render

    const playlistsStore = usePlaylistsStore(pinia);
    expect(playlistsStore.reorderPlaylistSongs).toHaveBeenCalledWith(1, [102, 103, 101]);
    expect(wrapper.vm.selectedSongs).toEqual([]);
  });
  
  it('calls reorderPlaylistSongs on drag end', async () => {
    const wrapper = mount(PlaylistDetail, {
      props: { playlist: mockPlaylist },
      global: { plugins: [pinia] },
    });

    // Simulate drag
    wrapper.vm.draggableSongs = [mockSongs[1], mockSongs[0], mockSongs[2]] as any;
    await wrapper.vm.onDragEnd();

    const playlistsStore = usePlaylistsStore(pinia);
    expect(playlistsStore.reorderPlaylistSongs).toHaveBeenCalledWith(1, [102, 101, 103]);
  });
});

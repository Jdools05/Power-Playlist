import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SongLibrary from '../SongLibrary.vue';
import type { Song } from 'shared';

let mockIsAuthenticated = true;
let mockSpotifyConnected = true;
const mockBulkEditSongs = vi.fn();

const mockSongs: Song[] = [
  {
    id: 1,
    name: 'Song with heavy weights',
    durationSeconds: 180,
    spotifyId: 'spotify_track_1',
    classIds: [],
    tagIds: [],
    usesWeights: true,
    weightCategory: 'heavy',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 2,
    name: 'Song without weights',
    durationSeconds: 200,
    classIds: [],
    tagIds: [],
    usesWeights: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 3,
    name: 'Song with light weights',
    durationSeconds: 220,
    classIds: [],
    tagIds: [],
    usesWeights: true,
    weightCategory: 'light',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

vi.mock('../../stores', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    // @ts-ignore
    ...actual,
    useSongsStore: vi.fn(() => ({
      songs: mockSongs,
      isLoading: false,
      formatDuration: (seconds: number) => `${Math.floor(seconds/60)}:${(seconds%60).toString().padStart(2,'0')}`,
      bulkEditSongs: mockBulkEditSongs,
      deleteSong: vi.fn(),
    })),
    useClassesStore: vi.fn(() => ({
      classes: [],
    })),
    useTagsStore: vi.fn(() => ({
      tags: [],
    })),
    useAuthStore: vi.fn(() => ({
      isAuthenticated: mockIsAuthenticated,
    })),
    useSpotifyStore: vi.fn(() => ({
      isConnected: mockSpotifyConnected,
    })),
    useNotificationsStore: vi.fn(() => ({
      showNotification: vi.fn(),
    })),
  };
});

function mountSongLibrary() {
  return mount(SongLibrary, {
    global: {
      stubs: {
        SongFilter: {
          template: '<div />',
          props: ['songs'],
          emits: ['update:filtered-songs'],
          mounted() {
            this.$emit('update:filtered-songs', this.songs);
          },
        },
        BulkSongEditModal: {
          template: `
            <div v-if="show">
              <button class="apply-bulk" @click="$emit('apply', { updateMode: 'add', classIds: [1] })">
                Apply
              </button>
            </div>
          `,
          props: ['show', 'selectedCount', 'isSubmitting'],
          emits: ['close', 'apply'],
        },
      },
    },
  });
}

describe('SongLibrary.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockIsAuthenticated = true;
    mockSpotifyConnected = true;
    vi.clearAllMocks();
  });

  it('displays weight information for songs that use them', async () => {
    const wrapper = mountSongLibrary();
    
    await wrapper.vm.$nextTick();

    // sortedSongs is sorting by name, so we need to find the correct card
    const heavySongCard = wrapper.findAll('.song-card').filter(w => w.text().includes('Song with heavy weights'))[0];
    const heavyWeightSpan = heavySongCard.find('.weights');
    expect(heavyWeightSpan.exists()).toBe(true);
    expect(heavyWeightSpan.text()).toContain('Heavy');
    expect(heavyWeightSpan.classes()).toContain('weight-heavy');

    const noWeightSongCard = wrapper.findAll('.song-card').filter(w => w.text().includes('Song without weights'))[0];
    expect(noWeightSongCard.find('.weights').exists()).toBe(false);
    
    const lightSongCard = wrapper.findAll('.song-card').filter(w => w.text().includes('Song with light weights'))[0];
    const lightWeightSpan = lightSongCard.find('.weights');
    expect(lightWeightSpan.exists()).toBe(true);
    expect(lightWeightSpan.text()).toContain('Light');
    expect(lightWeightSpan.classes()).toContain('weight-light');
  });

  it('shows Spotify linked badge for songs with spotifyId', async () => {
    const wrapper = mountSongLibrary();

    await wrapper.vm.$nextTick();

    const linkedSongCard = wrapper.findAll('.song-card').find(w => w.text().includes('Song with heavy weights'));
    const unlinkedSongCard = wrapper.findAll('.song-card').find(w => w.text().includes('Song without weights'));

    expect(linkedSongCard?.find('.spotify-link').exists()).toBe(true);
    expect(linkedSongCard?.text()).toContain('Spotify linked');
    expect(unlinkedSongCard?.find('.spotify-link').exists()).toBe(false);
  });

  it('hides Spotify linked badges when Spotify is disconnected', async () => {
    mockSpotifyConnected = false;

    const wrapper = mountSongLibrary();

    await wrapper.vm.$nextTick();

    expect(wrapper.find('.spotify-link').exists()).toBe(false);
  });

  it('bulk edits selected songs', async () => {
    const wrapper = mountSongLibrary();
    await wrapper.vm.$nextTick();

    const bulkModeButton = wrapper.findAll('button').find(button => button.text().includes('Bulk Edit Songs'));
    expect(bulkModeButton).toBeDefined();
    await bulkModeButton!.trigger('click');

    const heavySongCard = wrapper.findAll('.song-card').find(card => card.text().includes('Song with heavy weights'));
    const noWeightSongCard = wrapper.findAll('.song-card').find(card => card.text().includes('Song without weights'));
    expect(heavySongCard).toBeDefined();
    expect(noWeightSongCard).toBeDefined();

    await heavySongCard!.find('.bulk-checkbox input').setValue(true);
    await noWeightSongCard!.find('.bulk-checkbox input').setValue(true);

    const editSelectedButton = wrapper.findAll('button').find(button => button.text().includes('Edit Selected (2)'));
    expect(editSelectedButton).toBeDefined();
    await editSelectedButton!.trigger('click');

    await wrapper.find('.apply-bulk').trigger('click');

    expect(mockBulkEditSongs).toHaveBeenCalledTimes(1);
    expect(mockBulkEditSongs).toHaveBeenCalledWith(
      expect.arrayContaining([1, 2]),
      { updateMode: 'add', classIds: [1] }
    );
  });
});

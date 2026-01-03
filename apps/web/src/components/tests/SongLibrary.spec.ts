import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SongLibrary from '../SongLibrary.vue';
import type { Song } from 'shared';

const mockSongs: Song[] = [
  {
    id: 1,
    name: 'Song with heavy weights',
    durationSeconds: 180,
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
      formatDuration: (seconds: number) => `${Math.floor(seconds/60)}:${(seconds%60).toString().padStart(2,'0')}`,
    })),
    useClassesStore: vi.fn(() => ({
      classes: [],
    })),
    useTagsStore: vi.fn(() => ({
      tags: [],
    })),
  };
});

describe('SongLibrary.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('displays weight information for songs that use them', async () => {
    const wrapper = mount(SongLibrary, {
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
        },
      },
    });
    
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
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SongEdit from '../SongEdit.vue';
import type { Song } from 'shared';

const mockSong: Song = {
  id: 1,
  name: 'Test Song',
  durationSeconds: 180,
  classIds: [],
  tagIds: [],
  usesWeights: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUpdateSong = vi.fn();
vi.mock('../../stores', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        // @ts-ignore
        ...actual,
        useSongsStore: () => ({
            updateSong: mockUpdateSong,
        }),
        useClassesStore: () => ({
            classes: [],
        }),
        useTagsStore: () => ({
            tags: [],
        }),
    };
});

describe('SongEdit.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('submits updated song with weight information', async () => {
    const wrapper = mount(SongEdit, {
      props: { song: mockSong },
    });

    // Change form values
    await wrapper.find('#song-name').setValue('Updated Song Name');
    await wrapper.find('#uses-weights').setValue(true);
    await wrapper.find('input[type="radio"][value="heavy"]').setValue();

    // Submit the form
    await wrapper.find('form').trigger('submit.prevent');

    // Check if updateSong was called with the correct data
    expect(mockUpdateSong).toHaveBeenCalledWith(1, {
      name: 'Updated Song Name',
      durationSeconds: 180,
      spotifyId: undefined,
      classIds: [],
      tagIds: [],
      usesWeights: true,
      weightCategory: 'heavy',
    });
  });
});

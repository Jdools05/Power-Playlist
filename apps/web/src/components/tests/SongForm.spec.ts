import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SongForm from '../SongForm.vue';

// Mock the stores
const mockAddSong = vi.fn();
vi.mock('../../stores', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    // @ts-ignore
    ...actual,
    useSongsStore: () => ({
      addSong: mockAddSong,
    }),
    useClassesStore: () => ({
      classes: [{ id: 1, name: 'Yoga', createdAt: new Date(), updatedAt: new Date() }],
    }),
    useTagsStore: () => ({
      tags: [{ id: 1, name: 'Warm-up', createdAt: new Date(), updatedAt: new Date() }],
    }),
  };
});

describe('SongForm.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('submits a new song with weight information', async () => {
    const wrapper = mount(SongForm);

    // Fill out the form
    await wrapper.find('#song-name').setValue('Test Song');
    await wrapper.find('#uses-weights').setValue(true);
    // For radio buttons, we need to find the correct one and set it as checked
    await wrapper.find('input[type="radio"][value="heavy"]').setValue();


    // Submit the form
    await wrapper.find('form').trigger('submit.prevent');

    // Check if addSong was called with the correct data
    expect(mockAddSong).toHaveBeenCalledWith({
      name: 'Test Song',
      durationSeconds: 210, // Default 3m 30s
      spotifyId: undefined,
      classIds: [],
      tagIds: [],
      usesWeights: true,
      weightCategory: 'heavy',
    });
  });

  it('submits a new song without weight information', async () => {
    const wrapper = mount(SongForm);

    // Fill out the form
    await wrapper.find('#song-name').setValue('Test Song 2');
    await wrapper.find('#uses-weights').setValue(false);

    // Submit the form
    await wrapper.find('form').trigger('submit.prevent');

    // Check if addSong was called with the correct data
    expect(mockAddSong).toHaveBeenCalledWith({
      name: 'Test Song 2',
      durationSeconds: 210, // Default 3m 30s
      spotifyId: undefined,
      classIds: [],
      tagIds: [],
      usesWeights: false,
      weightCategory: undefined,
    });
  });
});

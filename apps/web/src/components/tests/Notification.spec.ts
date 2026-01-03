import { mount } from '@vue/test-utils';
import { createPinia, type Pinia } from 'pinia';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import Notification from '../Notification.vue';
import { useNotificationsStore } from '../../stores/notificationsStore';

describe('Notification.vue', () => {
  let pinia: Pinia;

  beforeEach(() => {
    pinia = createPinia();
    vi.useFakeTimers();
  });

  it('shows a success notification', async () => {
    const wrapper = mount(Notification, {
      global: {
        plugins: [pinia],
      },
    });

    const notificationsStore = useNotificationsStore();
    notificationsStore.showNotification('Success!', 'success');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.notification').exists()).toBe(true);
    expect(wrapper.find('.notification').classes()).toContain('success');
    expect(wrapper.text()).toBe('Success!');

    vi.runAllTimers();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.notification').exists()).toBe(false);
  });

  it('shows an error notification', async () => {
    const wrapper = mount(Notification, {
      global: {
        plugins: [pinia],
      },
    });

    const notificationsStore = useNotificationsStore();
    notificationsStore.showNotification('Error!', 'error');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.notification').exists()).toBe(true);
    expect(wrapper.find('.notification').classes()).toContain('error');
    expect(wrapper.text()).toBe('Error!');

    vi.runAllTimers();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.notification').exists()).toBe(false);
  });
});

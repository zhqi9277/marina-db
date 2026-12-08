import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RunningDrawer from './RunningDrawer.vue';
import { i18n } from '../i18n';
import { useMarinaStore } from '../stores/marina';
import type { DesktopApi } from '../types';

function bridge() {
  return {
    engines: vi.fn(async () => ({ engines: [] })),
    versions: vi.fn(async () => ({ engines: [] })),
    install: vi.fn(async () => ({})),
    cancelInstall: vi.fn(async () => ({ cancelled: true })),
    stop: vi.fn(async () => ({})),
    connection: vi.fn(async () => ({
      ref: 'mysql@8.4.11', key: 'mysql', label: 'MySQL', version: '8.4.11', host: '127.0.0.1',
      port: 3306, endpoint: null, command: 'marina exec mysql@8.4.11', account: { mode: 'disabled' },
    })),
  };
}

describe('Running instances drawer', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_running_01_lists_running_instances_and_opens_detail_logs_or_stop', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'mysql', label: 'MySQL', installed: ['8.4.11'], version: '8.4.11', runningVersion: '8.4.11',
      port: 3306, state: 'running',
    }];

    const wrapper = mount(RunningDrawer, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('MySQL');
    expect(wrapper.text()).toContain('mysql@8.4.11');
    expect(wrapper.text()).toContain('3306');

    const button = (text: string) => wrapper.findAll('button').find((item) => item.text().trim() === text);

    await button('停止')?.trigger('click');
    expect(api.stop).toHaveBeenCalledWith('mysql@8.4.11');

    await button('日志')?.trigger('click');
    expect(wrapper.emitted('open-logs')?.[0]).toEqual(['mysql@8.4.11']);
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false]);

    store.engines = [{
      key: 'mysql', label: 'MySQL', installed: ['8.4.11'], version: '8.4.11', runningVersion: '8.4.11',
      port: 3306, state: 'running',
    }];
    const detailWrapper = mount(RunningDrawer, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();
    const detailButton = detailWrapper.findAll('button').find((item) => item.text().trim() === '详情');
    await detailButton?.trigger('click');
    expect(detailWrapper.emitted('open-detail')?.[0]).toEqual(['mysql@8.4.11']);
    expect(detailWrapper.emitted('update:modelValue')?.at(-1)).toEqual([false]);
  });
});

import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Detail from './Detail.vue';
import { i18n } from '../i18n';
import { useMarinaStore } from '../stores/marina';
import type { DesktopApi } from '../types';

function bridge() {
  return {
    engines: vi.fn(async () => ({ engines: [] })),
    versions: vi.fn(async () => ({ engines: [] })),
    install: vi.fn(async () => ({})),
    use: vi.fn(async () => ({})),
    remove: vi.fn(async () => ({})),
    start: vi.fn(async () => ({})),
    stop: vi.fn(async () => ({})),
    restart: vi.fn(async () => ({})),
    status: vi.fn(async () => ({})),
    logs: vi.fn(async () => ({ ref: 'redis@7.4.1', lines: 80, text: '' })),
    connection: vi.fn(async () => ({
      ref: 'redis@7.4.1', key: 'redis', label: 'Redis', version: '7.4.1', host: '127.0.0.1',
      port: 6379, endpoint: null, command: 'marina exec redis@7.4.1', account: { user: 'root', password: 'root', mode: 'password' },
    })),
    changePort: vi.fn(async () => ({})),
    changeAccount: vi.fn(async () => ({})),
    autostartStatus: vi.fn(async () => ({ ids: [] })),
    autostartEnable: vi.fn(async () => ({})),
    autostartDisable: vi.fn(async () => ({})),
    doctor: vi.fn(async () => []),
  };
}

describe('Detail connection panel', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    i18n.global.locale.value = 'zh';
  });

  it('test_m5_07_ac7_connection_edits_in_place', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'redis', label: 'Redis', installed: ['7.4.1'], version: '7.4.1', port: 6379, state: 'running' as const,
    }];
    store.select('redis@7.4.1');
    await store.loadConnection('redis@7.4.1');

    const wrapper = mount(Detail, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.text()).toContain('连接信息');
    expect(wrapper.text()).toContain('6379');
    expect(wrapper.text()).toContain('开机启动');
    expect(wrapper.text()).not.toContain('修改端口');

    const edit = wrapper.findAll('button').find((button) => button.text().trim() === '编辑');
    expect(edit).toBeTruthy();
    await edit?.trigger('click');

    expect(wrapper.find('.el-input-number').exists()).toBe(true);
    expect(wrapper.find('input[type="password"]').attributes('placeholder')).toBe('留空则不修改');
    expect(wrapper.findAll('button').some((button) => button.text().trim() === '保存')).toBe(true);

    const save = wrapper.findAll('button').find((button) => button.text().trim() === '保存');
    await save?.trigger('click');
    await flushPromises();

    expect(api.changePort).not.toHaveBeenCalled();
    expect(api.changeAccount).not.toHaveBeenCalled();
    expect(api.connection).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.el-input-number').exists()).toBe(false);
  });
});

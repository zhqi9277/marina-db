import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.vue';
import { i18n } from './i18n';
import type { DesktopApi } from './types';

function bridge() {
  return {
    engines: vi.fn(async () => ({ engines: [{
      key: 'redis', label: 'Redis', installed: ['7.4.1'], port: 6379, state: 'running' as const,
    }] })),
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
      port: 6379, endpoint: null, command: 'marina exec redis@7.4.1', account: { mode: 'disabled' },
    })),
    changePort: vi.fn(async () => ({})),
    changeAccount: vi.fn(async () => ({})),
    autostartStatus: vi.fn(async () => ({ ids: [] })),
    autostartEnable: vi.fn(async () => ({})),
    autostartDisable: vi.fn(async () => ({})),
    doctor: vi.fn(async () => []),
    onProgress: vi.fn(() => () => {}),
  };
}

describe('Marina desktop UI', () => {
  beforeEach(() => {
    window.marinaDesktop = bridge() as unknown as DesktopApi;
    i18n.global.locale.value = 'zh';
  });

  it('opens directly on the dashboard without onboarding or connection form', async () => {
    const wrapper = mount(App, {
      global: { plugins: [createPinia(), ElementPlus, i18n] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('仪表盘');
    expect(wrapper.text()).toContain('Redis');
    expect(wrapper.text()).not.toContain('欢迎引导');
    expect(wrapper.find('input[placeholder="服务地址"]').exists()).toBe(false);
    expect(wrapper.find('input[placeholder="连接令牌"]').exists()).toBe(false);
    const start = wrapper.findAll('.marina-card-actions button')
      .find((button) => button.text().trim() === '已启动');
    expect(start).toBeTruthy();
    expect(start?.attributes('disabled')).toBeDefined();
  });

  it('test_m2_03_ac3_engines_page_lists_engines_without_version_index', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const wrapper = mount(App, {
      global: { plugins: [createPinia(), ElementPlus, i18n] },
    });
    await flushPromises();
    await wrapper.findAll('.el-menu-item')[1]?.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('数据库与版本');
    expect(wrapper.text()).toContain('Redis');
    expect(wrapper.text()).toContain('7.4.1');
    expect(wrapper.findAll('.marina-engine-item').length).toBe(1);
    expect(wrapper.find('.marina-engine-item.active').text()).toContain('Redis');
    expect(wrapper.find('.marina-version-row').exists()).toBe(true);
    expect(wrapper.findAll('.marina-version-row .el-button').map((button) => button.text().trim()))
      .toEqual(['详情', '日志', '切换', '卸载']);

    await wrapper.findAll('.marina-version-row .el-button')[0]?.trigger('click');
    await flushPromises();
    expect(api.connection).toHaveBeenCalled();
  });
});

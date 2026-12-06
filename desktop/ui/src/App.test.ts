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
    environment: vi.fn(async () => ({
      runtime: '/tmp/marina-runtime', node: 'v22.0.0', platform: 'darwin', arch: 'arm64',
    })),
    dataHome: vi.fn(async () => ({
      home: '/tmp/marina-runtime', defaultHome: '/tmp/marina-runtime', packaged: true,
      overridden: false, pendingFrom: null,
    })),
    changeDataHome: vi.fn(async () => ({ changed: true })),
    appInfo: vi.fn(async () => ({
      name: 'Marina', version: '0.1.3', electron: '38.8.6', chrome: '140.0.0', node: '22.0.0',
      platform: 'darwin', arch: 'arm64', packaged: true,
      releasePage: 'https://github.com/zhqi9277/marina-db/releases',
      downloadDir: '/tmp/marina-downloads/Marina',
      changelog: [{ version: '0.1.3', date: '2026-12-06', sections: [{ title: 'Fixed', items: ['ad-hoc sign'] }] }],
    })),
    checkUpdate: vi.fn(async () => ({
      current: '0.1.3', latest: '0.1.3', available: false, release: null, asset: null, error: null,
    })),
    downloadUpdate: vi.fn(async () => ({ file: '/tmp/marina-downloads/Marina/Marina.dmg', bytes: 1, skipped: false })),
    openRelease: vi.fn(),
    openDownload: vi.fn(),
    cliInfo: vi.fn(async () => ({
      file: '/Users/tester/.local/bin/marina', dir: '/Users/tester/.local/bin', installed: false,
      stale: false, onPath: false, available: true,
      exe: '/Applications/Marina.app/Contents/MacOS/Marina',
      script: '/Applications/Marina.app/Contents/Resources/bin/marina.js',
      marinaHome: null, platform: 'darwin', rcFile: null, pathFix: '',
    })),
    installCli: vi.fn(async () => ({
      file: '/Users/tester/.local/bin/marina', changed: true, onPath: false, pathUpdated: false,
    })),
    removeCli: vi.fn(async () => ({ file: '/Users/tester/.local/bin/marina', removed: true })),
    onProgress: vi.fn(() => () => {}),
    systemLogs: vi.fn(async () => ({ entries: [], levels: [] })),
    clearSystemLogs: vi.fn(async () => ({ cleared: true })),
    onLog: vi.fn(() => () => {}),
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

  it('test_m5_01_ac1_about_page_shows_version_update_status_and_changelog', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const wrapper = mount(App, {
      global: { plugins: [createPinia(), ElementPlus, i18n] },
    });
    await flushPromises();

    const about = wrapper.findAll('.el-menu-item').find((item) => item.text().includes('关于'));
    await about?.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('关于 Marina');
    expect(wrapper.text()).toContain('0.1.3');
    expect(wrapper.text()).toContain('/tmp/marina-runtime');
    expect(wrapper.text()).toContain('已是最新版本');
    expect(wrapper.text()).toContain('ad-hoc sign');
    expect(wrapper.text()).toContain('全局命令');
    expect(wrapper.text()).toContain('安装 marina 命令');
    expect(api.checkUpdate).toHaveBeenCalledWith({ current: '0.1.3', platform: 'darwin', arch: 'arm64' });
  });
});

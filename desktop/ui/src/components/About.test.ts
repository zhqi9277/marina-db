import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import About from './About.vue';
import { i18n } from '../i18n';
import type { DesktopApi, DownloadResult, ProgressEvent, UpdateAsset } from '../types';

const ASSET: UpdateAsset = { name: 'Marina-0.1.7-mac-arm64.dmg', url: 'https://example.test/Marina-0.1.7.dmg', size: 1024 };
const FILE = '/tmp/downloads/Marina/Marina-0.1.7-mac-arm64.dmg';

function bridge() {
  return {
    appInfo: vi.fn(async () => ({
      name: 'marina-desktop', version: '0.1.6', electron: '38.8.6', chrome: '140.0.0', node: '22.0.0',
      platform: 'darwin', arch: 'arm64', packaged: true,
      releasePage: 'https://github.com/zhqi9277/marina-db/releases',
      downloadDir: '/tmp/downloads/Marina',
      changelog: [],
    })),
    environment: vi.fn(async () => ({ runtime: '/tmp/runtime', node: '22.0.0', platform: 'darwin', arch: 'arm64' })),
    dataHome: vi.fn(async () => ({
      home: '/Users/tester/Library/Application Support/Marina',
      defaultHome: '/Users/tester/Library/Application Support/Marina',
      packaged: true, overridden: false, pendingFrom: null,
    })),
    changeDataHome: vi.fn(async () => ({ changed: true })),
    cliInfo: vi.fn(async () => ({
      file: '/tmp/bin/marina', dir: '/tmp/bin', installed: true, stale: false, onPath: true, available: true,
      exe: '/Applications/Marina.app/Contents/MacOS/Marina', script: null, marinaHome: null, platform: 'darwin',
      rcFile: '/Users/tester/.zshrc', pathFix: 'export PATH="/tmp/bin:$PATH"',
    })),
    checkUpdate: vi.fn(async () => ({
      current: '0.1.6',
      latest: '0.1.7',
      available: true,
      release: { tag: 'desktop-v0.1.7', pageUrl: 'https://example.test/release', notes: '', publishedAt: null },
      asset: { ...ASSET },
      error: null,
    })),
    downloadUpdate: vi.fn<(payload: { asset: UpdateAsset; dir: string }) => Promise<DownloadResult>>(),
    openRelease: vi.fn(),
    openDownload: vi.fn(),
    onProgress: vi.fn<(callback: (event: ProgressEvent) => void) => () => void>(() => () => {}),
  };
}

describe('Online update', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_update_01_online_update_downloads_plain_payload_and_installs', async () => {
    let emit: ((event: ProgressEvent) => void) | undefined;
    let finish: ((result: DownloadResult) => void) | undefined;
    const api = bridge();
    api.downloadUpdate.mockImplementation(() => new Promise<DownloadResult>((resolve) => { finish = resolve; }));
    api.onProgress.mockImplementation((callback) => {
      emit = callback;
      return () => {};
    });
    window.marinaDesktop = api as unknown as DesktopApi;

    const wrapper = mount(About, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.text()).toContain('在线更新');
    expect(wrapper.text()).not.toContain('下载安装包');

    const update = wrapper.findAll('button').find((button) => button.text().trim() === '立即更新');
    await update?.trigger('click');
    await flushPromises();

    const payload = api.downloadUpdate.mock.calls[0][0];
    expect(() => structuredClone(payload)).not.toThrow();
    expect(payload.asset).toEqual(ASSET);
    expect(payload.dir).toBe('/tmp/downloads/Marina');

    emit?.({ phase: 'download', label: ASSET.name, received: 43, total: 100, percent: 43, speed: 1 });
    await nextTick();
    expect(wrapper.text()).toContain('正在下载更新 43%');

    finish?.({ file: FILE, bytes: 1024, skipped: false });
    await flushPromises();
    expect(wrapper.text()).toContain('更新已就绪');
    expect(wrapper.text()).not.toContain('正在下载更新');

    const install = wrapper.findAll('button').find((button) => button.text().trim() === '安装更新');
    await install?.trigger('click');
    await flushPromises();
    expect(api.openDownload).toHaveBeenCalledWith(FILE);
    expect(wrapper.text()).toContain('安装器已打开');
  });
});

describe('Data directory', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_datadir_01_about_shows_full_path_and_offers_change', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;

    const wrapper = mount(About, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.text()).toContain('/Users/tester/Library/Application Support/Marina');
    const change = wrapper.findAll('button').find((button) => button.text().trim() === '更改数据目录…');
    await change?.trigger('click');
    await flushPromises();

    expect(api.changeDataHome).toHaveBeenCalledTimes(1);
  });
});

describe('Global command', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_cli_01_about_shows_the_path_fix_when_the_directory_is_missing', async () => {
    const api = bridge();
    const info = await api.cliInfo();
    api.cliInfo.mockResolvedValue({ ...info, onPath: false });
    window.marinaDesktop = api as unknown as DesktopApi;

    const wrapper = mount(About, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.text()).toContain('目录不在 PATH 中');
    expect(wrapper.text()).toContain('/Users/tester/.zshrc');
    expect(wrapper.text()).toContain('export PATH="/tmp/bin:$PATH"');
    expect(wrapper.text()).toContain('复制命令');
  });
});

import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import InstallDrawer from './InstallDrawer.vue';
import { i18n } from '../i18n';
import { useMarinaStore } from '../stores/marina';
import type { DesktopApi } from '../types';

function bridge(install: () => Promise<Record<string, unknown>> = async () => ({})) {
  return {
    engines: vi.fn(async () => ({ engines: [] })),
    versions: vi.fn(async () => ({ engines: [] })),
    install: vi.fn(install),
    use: vi.fn(async () => ({})),
    remove: vi.fn(async () => ({})),
    start: vi.fn(async () => ({})),
    stop: vi.fn(async () => ({})),
    restart: vi.fn(async () => ({})),
    status: vi.fn(async () => ({})),
    logs: vi.fn(async () => ({ ref: 'mysql@8.4.11', lines: 80, text: '' })),
    connection: vi.fn(async () => null),
    changePort: vi.fn(async () => ({})),
    changeAccount: vi.fn(async () => ({})),
    autostartStatus: vi.fn(async () => ({ ids: [] })),
    autostartEnable: vi.fn(async () => ({})),
    autostartDisable: vi.fn(async () => ({})),
    doctor: vi.fn(async () => []),
    pickFile: vi.fn(async () => '/tmp/mysql-8.4.11-macos15-arm64.tar.gz'),
  };
}

describe('Install drawer local package', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    i18n.global.locale.value = 'zh';
  });

  it('test_m5_09_ac9_local_package_is_optional_and_picked_with_the_system_dialog', async () => {
    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'mysql', label: 'MySQL', installed: [], port: 3306, state: 'stopped',
    }];
    store.versionIndexes = [{
      engine: 'mysql', source: 'test', fetchedAt: '2026-12-06', versions: [{ version: '8.4.11', major: '8.4' }],
    }];

    const wrapper = mount(InstallDrawer, {
      props: { modelValue: true, initialRef: 'mysql@8.4' },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();

    const placeholder = 'input[placeholder="/path/to/package.tar.gz"]';
    expect(wrapper.find(placeholder).exists()).toBe(false);

    const toggle = wrapper.findAll('.el-checkbox').find((box) => box.text().includes('使用本地安装包'));
    expect(toggle).toBeTruthy();
    await toggle?.find('input').setValue(true);
    expect(wrapper.find(placeholder).exists()).toBe(true);

    const choose = wrapper.findAll('button').find((button) => button.text().trim() === '选择文件');
    await choose?.trigger('click');
    await flushPromises();

    expect(api.pickFile).toHaveBeenCalledOnce();
    expect((wrapper.find(placeholder).element as HTMLInputElement).value)
      .toBe('/tmp/mysql-8.4.11-macos15-arm64.tar.gz');
  });

  it('test_desktop_install_01_install_phase_status_replaces_indefinite_spinner', async () => {
    let finish: (() => void) | undefined;
    const api = bridge(() => new Promise<Record<string, unknown>>((resolve) => {
      finish = () => resolve({});
    }));
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'mysql', label: 'MySQL', installed: [], port: 3306, state: 'stopped',
    }];
    store.versionIndexes = [{
      engine: 'mysql', source: 'test', fetchedAt: '2026-12-06', versions: [{ version: '8.4.11', major: '8.4' }],
    }];

    const wrapper = mount(InstallDrawer, {
      props: { modelValue: true, initialRef: 'mysql@8.4' },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();

    const submit = wrapper.findAll('button').find((button) => button.text().trim() === '提交');
    await submit?.trigger('click');
    await flushPromises();
    expect(store.installing).toBe(true);
    expect(wrapper.find('.marina-install-phase').text()).toContain('准备中');

    store.applyProgress({ phase: 'download', label: 'mysql.tar.gz', received: 50, total: 100, percent: 50, speed: 1 });
    store.applyProgress({ phase: 'extract', label: 'mysql@8.4.11', received: 0, total: 0, percent: 0, speed: 0 });
    await nextTick();
    expect(wrapper.find('.marina-install-phase').text()).toContain('解压安装包');

    finish?.();
    await flushPromises();
    expect(store.installing).toBe(false);
    expect(wrapper.find('.marina-install-phase').exists()).toBe(false);
    expect(store.progress).toEqual({});
  });
});

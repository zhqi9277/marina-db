import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InstallDrawer from './InstallDrawer.vue';
import { i18n } from '../i18n';
import { useMarinaStore } from '../stores/marina';
import type { DesktopApi, RuntimeCheck } from '../types';

type InstallRequest = { ref: string; taskId?: string };

function bridge(
  install: (payload: InstallRequest) => Promise<Record<string, unknown>> = async () => ({}),
  runtimeCheck: () => Promise<RuntimeCheck> = async () => ({ required: null, found: [], match: null }),
) {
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
    runtimeCheck: vi.fn(runtimeCheck),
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

  it('test_desktop_install_01_submit_queues_a_task_and_closes_the_drawer', async () => {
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

    const payload = api.install.mock.calls[0][0];
    expect(payload.ref.startsWith('mysql@8.4')).toBe(true);
    expect(payload.taskId).toBeTruthy();
    expect(store.runningTasks.map((task) => task.ref)).toEqual([payload.ref]);
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false]);

    store.applyProgress({
      phase: 'download', label: 'mysql.tar.gz', received: 50, total: 100, percent: 50, speed: 1, taskId: payload.taskId,
    });
    expect(store.tasks[0].phase).toBe('download');
    expect(store.tasks[0].percent).toBe(50);

    store.applyProgress({
      phase: 'extract', label: 'mysql@8.4.11', received: 0, total: 0, percent: 0, speed: 0, taskId: payload.taskId,
    });
    expect(store.tasks[0].phase).toBe('extract');

    finish?.();
    await flushPromises();
    expect(store.tasks[0].status).toBe('done');
    expect(store.runningTasks).toEqual([]);
  });

  it('test_desktop_install_02_same_engine_install_waits_for_the_running_task', async () => {    const api = bridge();
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'mysql', label: 'MySQL', installed: [], port: 3306, state: 'stopped',
    }];
    store.versionIndexes = [{
      engine: 'mysql', source: 'test', fetchedAt: '2026-12-06', versions: [{ version: '8.4.11', major: '8.4' }],
    }];
    store.tasks = [{
      id: 'install-0', ref: 'mysql@8.4.11', status: 'running', phase: 'download',
      percent: 20, received: 2, total: 10, speed: 1, error: '', payload: { ref: 'mysql@8.4.11' },
    }];

    const wrapper = mount(InstallDrawer, {
      props: { modelValue: true, initialRef: 'mysql@8.4' },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();

    const submit = wrapper.findAll('button').find((button) => button.text().trim() === '提交');
    expect(submit?.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('该数据库正在安装');
  });

  it('test_desktop_install_04_missing_java_asks_before_downloading', async () => {
    const api = bridge(undefined, async () => ({ required: 21, found: [], match: null }));
    window.marinaDesktop = api as unknown as DesktopApi;
    const store = useMarinaStore();
    store.engines = [{
      key: 'neo4j',
      label: 'Neo4j',
      runtime: { kind: 'jre', major: '21' },
      installed: [],
      port: 7474,
      state: 'stopped',
    }];
    store.versionIndexes = [{
      engine: 'neo4j', source: 'test', fetchedAt: '2026-12-10', versions: [{ version: '2025.05.1', major: '2025' }],
    }];

    const wrapper = mount(InstallDrawer, {
      props: { modelValue: true, initialRef: 'neo4j@2025.05.1' },
      global: { plugins: [ElementPlus, i18n] },
    });
    await flushPromises();

    const submit = wrapper.findAll('button').find((button) => button.text().trim() === '提交');
    await submit?.trigger('click');
    await flushPromises();

    // nothing is queued until the JVM choice is made
    expect(api.install).not.toHaveBeenCalled();
    expect(api.runtimeCheck).toHaveBeenCalledWith({ ref: 'neo4j@2025.05.1', major: '21' });
    expect(document.body.textContent).toContain('需要 Java 运行时');

    const confirm = Array.from(document.querySelectorAll('.el-dialog__footer button'))
      .find((button) => button.textContent?.trim() === '提交') as HTMLElement | undefined;
    confirm?.click();
    await flushPromises();

    const payload = api.install.mock.calls[0][0] as unknown as { ref: string; java: string };
    expect(payload.ref).toBe('neo4j@2025.05.1');
    expect(payload.java).toBe('jre');
  });
});

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMarinaStore } from './marina';
import type { DesktopApi } from '../types';

type InstallRequest = { ref: string; taskId?: string };

function mockBridge(installImpl: (payload: InstallRequest) => Promise<Record<string, unknown>> = async (payload) => ({ ref: payload.ref })) {
  return {
    engines: vi.fn(async () => ({ engines: [{
      key: 'redis', label: 'Redis', installed: ['7.4.1'], port: 6379, state: 'running' as const,
    }] })),
    versions: vi.fn(async () => ({ engines: [] })),
    install: vi.fn(installImpl),
    use: vi.fn(async () => ({})),
    remove: vi.fn(async () => ({})),
    start: vi.fn(async () => ({})),
    stop: vi.fn(async () => ({})),
    restart: vi.fn(async () => ({})),
    status: vi.fn(async () => ({})),
    logs: vi.fn(async () => ({ ref: 'redis@7.4.1', lines: 80, text: 'ready' })),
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
    cancelInstall: vi.fn(async () => ({ cancelled: true })),
    onProgress: vi.fn(() => () => {}),
  };
}

describe('marina store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('refreshes engines through the desktop bridge', async () => {
    const bridge = mockBridge();
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    await store.refresh();

    expect(bridge.engines).toHaveBeenCalledOnce();
    expect(store.engines.map((row) => row.key)).toEqual(['redis']);
    expect(store.runningCount).toBe(1);
    expect(store.installedCount).toBe(1);
  });

  it('test_m2_03_ac3_remote_version_failure_stays_quiet', async () => {
    const bridge = mockBridge();
    bridge.versions.mockRejectedValueOnce(new Error('TLS handshake failed'));
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    await store.refreshVersions();

    expect(store.error).toBe('');
    expect(store.versionError).toContain('TLS handshake failed');
    expect(store.versionIndexes).toEqual([]);
  });

  it('keeps progress events from the bridge', async () => {
    const bridge = mockBridge();
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    store.applyProgress({ phase: 'download', label: 'redis.tar.gz', received: 5, total: 10, percent: 50, speed: 1 });

    expect(store.progress['redis.tar.gz'].percent).toBe(50);
  });

  it('test_desktop_install_03_two_engines_download_at_once_and_progress_follows_the_task_id', async () => {
    const resolvers: Array<() => void> = [];
    const bridge = mockBridge(() => new Promise<Record<string, unknown>>((resolve) => {
      resolvers.push(() => resolve({}));
    }));
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    const mysql = store.startInstall({ ref: 'mysql@8.4.11' });
    const redis = store.startInstall({ ref: 'redis@7.4.1' });
    expect(store.runningTasks.map((task) => task.ref)).toEqual(['redis@7.4.1', 'mysql@8.4.11']);
    expect(bridge.install).toHaveBeenCalledTimes(2);

    const ids = bridge.install.mock.calls.map((call) => call[0].taskId);
    store.applyProgress({
      phase: 'download', label: 'mysql.tar.gz', received: 40, total: 100, percent: 40, speed: 2, taskId: ids[0],
    });
    store.applyProgress({
      phase: 'download', label: 'redis.tar.gz', received: 90, total: 100, percent: 90, speed: 3, taskId: ids[1],
    });

    const byRef = Object.fromEntries(store.tasks.map((task) => [task.ref, task]));
    expect(byRef['mysql@8.4.11'].percent).toBe(40);
    expect(byRef['redis@7.4.1'].percent).toBe(90);
    expect(store.progress).toEqual({});

    resolvers.forEach((resolve) => resolve());
    await Promise.all([mysql, redis]);
    expect(store.runningTasks).toEqual([]);
    expect(store.tasks.every((task) => task.status === 'done')).toBe(true);
  });

  it('test_desktop_install_04_same_engine_cannot_start_twice', async () => {
    let finish: (() => void) | undefined;
    const bridge = mockBridge(() => new Promise<Record<string, unknown>>((resolve) => {
      finish = () => resolve({});
    }));
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    const first = store.startInstall({ ref: 'mysql@8.4.11' });
    const second = await store.startInstall({ ref: 'mysql@8.4.12' });

    expect(second).toBe(false);
    expect(bridge.install).toHaveBeenCalledOnce();
    expect(store.engineBusy('mysql')).toBe(true);
    expect(store.engineBusy('redis')).toBe(false);

    finish?.();
    await first;
    expect(store.engineBusy('mysql')).toBe(false);
  });

  it('test_desktop_install_05_cancel_and_retry_keep_one_task_per_attempt', async () => {
    let fail: ((error: Error) => void) | undefined;
    const bridge = mockBridge(() => new Promise<Record<string, unknown>>((_resolve, reject) => {
      fail = reject;
    }));
    window.marinaDesktop = bridge as unknown as DesktopApi;
    const store = useMarinaStore();

    const started = store.startInstall({ ref: 'mysql@8.4.11' });
    expect(store.engineBusy('mysql')).toBe(true);

    await store.cancelTask('install-1');
    expect(bridge.cancelInstall).toHaveBeenCalledWith({ taskId: 'install-1' });
    expect(store.tasks[0].status).toBe('cancelled');
    expect(store.engineBusy('mysql')).toBe(false);

    fail?.(Object.assign(new Error('install cancelled'), { code: 'CANCELLED' }));
    await started;
    expect(store.tasks[0].status).toBe('cancelled');

    store.retryTask('install-1');
    expect(store.tasks.map((task) => task.ref)).toEqual(['mysql@8.4.11']);
    expect(store.tasks[0].status).toBe('running');
    expect(store.tasks[0].id).toBe('install-2');
  });
});

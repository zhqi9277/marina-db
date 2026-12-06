import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMarinaStore } from './marina';
import type { DesktopApi } from '../types';

function mockBridge() {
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
});

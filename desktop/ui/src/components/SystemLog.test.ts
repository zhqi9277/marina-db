import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SystemLog from './SystemLog.vue';
import { i18n } from '../i18n';
import { useMarinaStore } from '../stores/marina';
import type { DesktopApi, SystemLogEntry } from '../types';

const ENTRIES: SystemLogEntry[] = [
  { id: 1, at: '2026-12-06T10:00:00.000Z', level: 'info', source: 'main', message: 'engines loaded' },
  { id: 2, at: '2026-12-06T10:00:01.000Z', level: 'warn', source: 'core', message: 'port 3306 already busy' },
  { id: 3, at: '2026-12-06T10:00:02.000Z', level: 'error', source: 'core', message: 'sha256 mismatch for payload.bin' },
];

function bridge(entries: SystemLogEntry[] = ENTRIES) {
  return {
    systemLogs: vi.fn(async () => ({ entries, levels: ['debug', 'info', 'success', 'warn', 'error'] })),
    clearSystemLogs: vi.fn(async () => ({ cleared: true })),
  };
}

describe('System log page', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_log_01_system_log_shows_levels_and_filters', async () => {
    window.marinaDesktop = bridge() as unknown as DesktopApi;
    const store = useMarinaStore();

    const wrapper = mount(SystemLog, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(store.systemLogs.map((row) => row.level)).toEqual(['info', 'warn', 'error']);
    expect(wrapper.findAll('.marina-log-row').length).toBe(3);
    expect(wrapper.find('.marina-log-row--warn').text()).toContain('警告');
    expect(wrapper.find('.marina-log-row--error').text()).toContain('错误');
    expect(wrapper.find('.marina-log-foot').text()).toContain('共 3 条');

    const errorFilter = wrapper.findAll('.el-radio-button').find((button) => button.text() === '错误');
    await errorFilter?.find('input').setValue(true);
    await flushPromises();

    expect(wrapper.findAll('.marina-log-row').length).toBe(1);
    expect(wrapper.text()).toContain('sha256 mismatch for payload.bin');
    expect(wrapper.text()).not.toContain('engines loaded');

    await wrapper.find('.marina-log-search input').setValue('mismatch');
    await flushPromises();
    expect(wrapper.findAll('.marina-log-row').length).toBe(1);

    await wrapper.find('.marina-log-search input').setValue('nothing here');
    await flushPromises();
    expect(wrapper.findAll('.marina-log-row').length).toBe(0);
    expect(wrapper.text()).toContain('暂无日志');
  });

  it('test_desktop_log_02_live_entries_append_to_the_page', async () => {
    window.marinaDesktop = bridge([]) as unknown as DesktopApi;
    const store = useMarinaStore();

    const wrapper = mount(SystemLog, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();
    expect(wrapper.text()).toContain('暂无日志');

    store.appendLog({ id: 9, at: '2026-12-06T10:05:00.000Z', level: 'success', source: 'core', message: 'datadir initialized' });
    await flushPromises();

    expect(wrapper.findAll('.marina-log-row').length).toBe(1);
    expect(wrapper.find('.marina-log-row--success').text()).toContain('成功');
    expect(wrapper.text()).toContain('datadir initialized');
  });
});

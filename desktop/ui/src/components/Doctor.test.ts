import { flushPromises, mount } from '@vue/test-utils';
import ElementPlus from 'element-plus';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Doctor from './Doctor.vue';
import { i18n } from '../i18n';
import type { DesktopApi, DoctorRow } from '../types';

const ROWS: DoctorRow[] = [
  { name: 'platform', value: 'macOS arm64', ok: true },
  { name: 'MARINA_HOME', value: '/readonly/runtime', ok: false },
  { name: 'tar', value: 'missing', ok: false },
  { name: 'node', value: '18.19.0', ok: true },
];

function bridge(rows: DoctorRow[] = ROWS) {
  return { doctor: vi.fn(async () => rows) };
}

describe('Doctor page', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    i18n.global.locale.value = 'zh';
  });

  it('test_desktop_doctor_01_summary_labels_and_failure_hints', async () => {
    window.marinaDesktop = bridge() as unknown as DesktopApi;

    const wrapper = mount(Doctor, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.find('.marina-doctor-summary').text()).toContain('4 项检查中 2 项异常');
    const cards = wrapper.findAll('.marina-doctor-card');
    expect(cards.length).toBe(4);
    expect(cards[0].classes()).toContain('marina-doctor-card--bad');
    expect(cards[1].classes()).toContain('marina-doctor-card--bad');
    expect(cards[2].classes()).not.toContain('marina-doctor-card--bad');

    expect(wrapper.text()).toContain('数据目录');
    expect(wrapper.text()).toContain('MARINA_HOME');
    expect(wrapper.text()).toContain('归档工具 tar');
    expect(cards[0].find('.marina-doctor-hint').text()).toContain('数据目录不可写');
    expect(cards[1].find('.marina-doctor-hint').text()).toContain('缺少可用的 tar');
    expect(cards[0].find('.el-tag').text()).toBe('异常');
  });

  it('test_desktop_doctor_02_all_checks_passed_summary', async () => {
    window.marinaDesktop = bridge([
      { name: 'platform', value: 'macOS arm64', ok: true },
      { name: 'ports', value: 'no foreign listeners', ok: true },
      { name: 'libs', value: 'all inspected engine libraries are self-contained (2 checked)', ok: true },
    ]) as unknown as DesktopApi;

    const wrapper = mount(Doctor, { global: { plugins: [ElementPlus, i18n] } });
    await flushPromises();

    expect(wrapper.find('.marina-doctor-summary').text()).toContain('3 项检查全部通过');
    expect(wrapper.find('.marina-doctor-summary').classes()).not.toContain('marina-doctor-summary--bad');
    expect(wrapper.findAll('.marina-doctor-card--bad').length).toBe(0);
    expect(wrapper.text()).toContain('端口占用');
    expect(wrapper.text()).toContain('无外部端口占用');
    expect(wrapper.text()).toContain('已检查 2 个引擎');
  });
});

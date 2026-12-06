import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '../api';
import type { LifecycleAction } from '../lifecycle';
import type {
  ConnectionInfo, DoctorRow, EngineRow, InstallPayload, ProgressEvent, VersionIndex,
} from '../types';

export const useMarinaStore = defineStore('marina', () => {
  const engines = ref<EngineRow[]>([]);
  const versionIndexes = ref<VersionIndex[]>([]);
  const loading = ref(false);
  const error = ref('');
  const versionError = ref('');
  const selectedRef = ref('');
  const logRef = ref('');
  const logLines = ref(0);
  const logs = ref('');
  const connection = ref<ConnectionInfo | null>(null);
  const doctor = ref<DoctorRow[]>([]);
  const autostart = ref<Record<string, unknown>>({});
  const progress = ref<Record<string, ProgressEvent>>({});
  const installTarget = ref<string | null>(null);

  const runningCount = computed(() => engines.value.filter((row) => row.state === 'running').length);
  const installedCount = computed(() => engines.value.filter((row) => row.installed.length).length);
  const selectedEngine = computed(() => {
    if (!selectedRef.value) return null;
    const key = selectedRef.value.split('@')[0];
    return engines.value.find((row) => row.key === key) || null;
  });

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    loading.value = true;
    error.value = '';
    try {
      return await fn();
    } catch (cause) {
      console.error(`[marina renderer] failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      error.value = cause instanceof Error ? cause.message : String(cause);
      return undefined;
    } finally {
      loading.value = false;
    }
  }

  async function refresh() {
    const data = await run(() => api.engines());
    console.log(`[marina renderer] engines loaded: ${data?.engines?.length ?? 0}`);
    if (data) engines.value = data.engines;
  }

  async function refreshVersions() {
    versionError.value = '';
    try {
      const data = await api.versions();
      versionIndexes.value = data.engines;
    } catch (cause) {
      versionError.value = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function install(payload: InstallPayload) {
    const data = await run(() => api.install(payload));
    if (data) {
      installTarget.value = null;
      await refresh();
    }
    return data;
  }

  async function lifecycle(refValue: string, action: LifecycleAction) {
    const call = action === 'start' ? api.start : action === 'stop' ? api.stop : api.restart;
    const data = await run(() => call(refValue));
    if (data) await refresh();
    return data;
  }

  async function changeVersion(refValue: string, restart = false) {
    const data = await run(() => api.use({ ref: refValue, restart }));
    if (data) await refresh();
    return data;
  }

  async function remove(refValue: string, purge = false) {
    const data = await run(() => api.remove({ ref: refValue, purge }));
    if (data) await refresh();
    return data;
  }

  async function loadConnection(refValue: string) {
    const data = await run(() => api.connection(refValue));
    if (data) connection.value = data;
  }

  async function loadLogs(refValue: string, lines = logLines.value) {
    logRef.value = refValue;
    logLines.value = lines;
    const data = await run(() => api.logs(refValue, lines));
    if (data) logs.value = data.text;
  }

  async function runDoctor() {
    const data = await run(() => api.doctor());
    if (data) doctor.value = data;
  }

  async function refreshAutostart() {
    const data = await run(() => api.autostartStatus());
    if (data) autostart.value = data;
  }

  async function setAutostart(refs: string[], enabled: boolean) {
    const data = await run(() => (enabled ? api.autostartEnable(refs) : api.autostartDisable(refs)));
    if (data) await refreshAutostart();
  }

  async function changePort(refValue: string, port: number) {
    const data = await run(() => api.changePort(refValue, port));
    if (data) await refresh();
    return data;
  }

  async function changeAccount(refValue: string, user?: string, password?: string) {
    const data = await run(() => api.changeAccount(refValue, user, password));
    if (data) await loadConnection(refValue);
    return data;
  }

  function applyProgress(event: ProgressEvent) {
    progress.value = { ...progress.value, [event.label]: event };
  }

  function clearProgress() {
    progress.value = {};
  }

  function select(refValue: string) {
    selectedRef.value = refValue;
  }

  function openInstall(refValue = '') {
    installTarget.value = refValue;
  }

  function closeInstall() {
    installTarget.value = null;
  }

  return {
    engines, versionIndexes, loading, error, versionError, selectedRef, logRef, logLines, logs,
    connection, doctor, autostart, progress, installTarget, runningCount,
    installedCount, selectedEngine, refresh, refreshVersions, install, lifecycle,
    changeVersion, remove, loadConnection, loadLogs, runDoctor, refreshAutostart,
    setAutostart, changePort, changeAccount, applyProgress, clearProgress, select,
    openInstall, closeInstall,
  };
});

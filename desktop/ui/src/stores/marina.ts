import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '../api';
import type { LifecycleAction } from '../lifecycle';
import type {
  ConnectionInfo, DoctorRow, EngineRow, InstallPayload, ProgressEvent, SystemLogEntry, VersionIndex,
} from '../types';

export type InstallTaskStatus = 'running' | 'done' | 'error' | 'cancelled';

export interface InstallTask {
  id: string;
  ref: string;
  status: InstallTaskStatus;
  phase: string;
  percent: number;
  received: number;
  total: number;
  speed: number;
  error: string;
  payload: InstallPayload;
}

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
  const doctorAt = ref('');
  const autostart = ref<Record<string, unknown>>({});
  const progress = ref<Record<string, ProgressEvent>>({});
  const tasks = ref<InstallTask[]>([]);
  const tasksOpen = ref(false);
  const installTarget = ref<string | null>(null);
  const systemLogs = ref<SystemLogEntry[]>([]);

  const runningCount = computed(() => engines.value.filter((row) => row.state === 'running').length);
  const installedCount = computed(() => engines.value.filter((row) => row.installed.length).length);
  const runningTasks = computed(() => tasks.value.filter((task) => task.status === 'running'));
  const busyEngines = computed(() => new Set(runningTasks.value.map((task) => task.ref.split('@')[0])));
  const selectedEngine = computed(() => {
    if (!selectedRef.value) return null;
    const key = selectedRef.value.split('@')[0];
    return engines.value.find((row) => row.key === key) || null;
  });

  function engineBusy(key: string) {
    return busyEngines.value.has(key);
  }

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

  let installSeq = 0;

  // Every install becomes a task in the download list, so several engines can be
  // fetched at the same time; the promise settles the task, progress events only
  // update it.
  async function startInstall(payload: InstallPayload) {
    const engineKey = payload.ref.split('@')[0];
    if (engineBusy(engineKey)) return false;
    const id = `install-${++installSeq}`;
    const task: InstallTask = {
      id,
      ref: payload.ref,
      status: 'running',
      phase: 'start',
      percent: 0,
      received: 0,
      total: 0,
      speed: 0,
      error: '',
      payload,
    };
    tasks.value = [task, ...tasks.value].slice(0, 20);
    error.value = '';
    try {
      await api.install({ ...payload, taskId: id });
      patchTask(id, { status: 'done', phase: 'finish', percent: 100 });
      await refresh();
      return true;
    } catch (cause) {
      const current = tasks.value.find((item) => item.id === id);
      if (current?.status === 'cancelled') return false;
      patchTask(id, { status: 'error', error: cause instanceof Error ? cause.message : String(cause) });
      return false;
    }
  }

  async function cancelTask(id: string) {
    const task = tasks.value.find((item) => item.id === id);
    if (!task || task.status !== 'running') return;
    try {
      await api.cancelInstall({ taskId: id });
    } catch {
      // the task settles through its install promise either way
    }
    patchTask(id, { status: 'cancelled', phase: 'cancelled' });
  }

  function retryTask(id: string) {
    const task = tasks.value.find((item) => item.id === id);
    if (!task || task.status === 'running') return;
    tasks.value = tasks.value.filter((item) => item.id !== id);
    return startInstall(task.payload);
  }

  function patchTask(id: string, patch: Partial<InstallTask>) {
    tasks.value = tasks.value.map((task) => (task.id === id ? { ...task, ...patch } : task));
  }

  function clearFinishedTasks() {
    tasks.value = tasks.value.filter((task) => task.status === 'running');
  }

  function taskError(refValue: string) {
    const failed = tasks.value.find((task) => task.ref === refValue && task.status === 'error');
    return failed?.error || error.value;
  }

  function openTasks() {
    tasksOpen.value = true;
  }

  function closeTasks() {
    tasksOpen.value = false;
  }

  function openInstall(refValue = '') {
    installTarget.value = refValue;
  }

  function closeInstall() {
    installTarget.value = null;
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
    if (data) {
      doctor.value = data;
      doctorAt.value = new Date().toISOString();
    }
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
    if (event.taskId && tasks.value.some((task) => task.id === event.taskId)) {
      patchTask(event.taskId, {
        phase: event.phase,
        percent: event.percent,
        received: event.received,
        total: event.total,
        speed: event.speed,
      });
      return;
    }
    const next = { ...progress.value };
    if (event.phase === 'done' || event.phase === 'finish') delete next[event.label];
    else next[event.label] = event;
    progress.value = next;
  }

  function clearProgress() {
    progress.value = {};
  }

  function select(refValue: string) {
    selectedRef.value = refValue;
  }

  const SYSTEM_LOG_LIMIT = 2000;

  function appendLog(entry: SystemLogEntry) {
    const next = systemLogs.value.concat(entry);
    systemLogs.value = next.length > SYSTEM_LOG_LIMIT ? next.slice(-SYSTEM_LOG_LIMIT) : next;
  }

  async function loadSystemLogs() {
    const data = await run(() => api.systemLogs({ limit: SYSTEM_LOG_LIMIT }));
    if (data) systemLogs.value = data.entries;
  }

  async function clearSystemLogs() {
    await run(() => api.clearSystemLogs());
    systemLogs.value = [];
  }

  return {
    engines, versionIndexes, loading, error, versionError, selectedRef, logRef, logLines, logs,
    connection, doctor, doctorAt, autostart, progress, tasks, tasksOpen, installTarget,
    runningTasks, runningCount, installedCount, selectedEngine, engineBusy, refresh, refreshVersions,
    startInstall, cancelTask, retryTask, lifecycle, changeVersion, remove, loadConnection, loadLogs, runDoctor,
    refreshAutostart, setAutostart, changePort, changeAccount, applyProgress, clearProgress,
    clearFinishedTasks, openTasks, closeTasks, taskError, select, openInstall, closeInstall, systemLogs,
    appendLog, loadSystemLogs, clearSystemLogs,
  };
});

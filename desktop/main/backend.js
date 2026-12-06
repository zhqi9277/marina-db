// Main-process side of the IPC bridge: one utilityProcess owns all core calls.
import { fileURLToPath } from 'node:url';
import { request } from '../core/commands.js';
import { coreLogEvent, systemLog } from '../../src/core/systemlog.js';

const WORKER_FILE = fileURLToPath(new URL('../worker/entry.js', import.meta.url));

export async function createBackend({ home, legacyHome } = {}) {
  const { utilityProcess } = await import('electron');
  const env = { ...process.env };
  if (home) env.MARINA_HOME = home;
  if (legacyHome) env.MARINA_LEGACY_HOME = legacyHome;
  console.log('[marina] forking utilityProcess');
  const child = utilityProcess.fork(WORKER_FILE, [], { env, stdio: 'inherit' });
  const pending = new Map();
  const listeners = new Map();
  let nextId = 1;
  let exitError = null;

  child.on('message', (message) => {
    if (message?.type === 'event') {
      if (message.name === 'log') systemLog.push(coreLogEvent(message.payload || {}));
      for (const callback of listeners.get(message.name) || []) callback(message.payload);
      return;
    }
    if (message?.type !== 'response') return;
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(Object.assign(new Error(message.error.message), { code: message.error.code }));
  });

  child.on('exit', (code) => {
    console.warn(`[marina worker] exit ${code}`);
    exitError = new Error(`marina worker exited with ${code}`);
    for (const entry of pending.values()) entry.reject(exitError);
    pending.clear();
  });

  return {
    invoke(name, payload = {}) {
      if (exitError) return Promise.reject(exitError);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        child.postMessage(request(id, name, payload));
      });
    },
    on(name, callback) {
      const all = listeners.get(name) || [];
      all.push(callback);
      listeners.set(name, all);
      return () => listeners.set(name, (listeners.get(name) || []).filter((fn) => fn !== callback));
    },
    dispose() {
      child.kill();
    },
  };
}

export function registerIpc(ipcMain, backend) {
  ipcMain.handle('marina:command', async (_event, message) => {
    console.debug(`[marina ipc] ${message.name}`);
    const result = await backend.invoke(message.name, message.payload);
    console.debug(`[marina ipc] ${message.name} ok`);
    return result;
  });
  ipcMain.handle('marina:system-logs', async (_event, query) => systemLog.list(query || {}));
  ipcMain.handle('marina:system-logs-clear', async () => {
    systemLog.clear();
    return { cleared: true };
  });
  return (webContents) => {
    const send = (type, payload) => {
      if (!webContents.isDestroyed()) webContents.send('marina:event', { type, payload });
    };
    const stopProgress = backend.on('progress', (payload) => send('progress', payload));
    const stopLogs = systemLog.subscribe((entry) => send('log', entry));
    return () => {
      stopProgress();
      stopLogs();
    };
  };
}

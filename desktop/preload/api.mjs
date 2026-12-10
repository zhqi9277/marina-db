// Renderer-facing whitelist. No arbitrary command names cross this boundary.
export function exposeDesktopApi(contextBridge, ipcRenderer) {
  const invoke = (name, payload = {}) => ipcRenderer.invoke('marina:command', { name, payload });

  contextBridge.exposeInMainWorld('marinaDesktop', {
    engines: () => invoke('engines.list'),
    versions: (keys) => invoke('versions.list', { keys }),
    install: (payload) => invoke('install', payload),
    cancelInstall: (payload) => invoke('install.cancel', payload),
    runtimeCheck: (payload) => invoke('runtime.check', payload),
    use: (payload) => invoke('use', payload),
    remove: (payload) => invoke('remove', payload),
    start: (ref) => invoke('instance.start', { ref }),
    stop: (ref) => invoke('instance.stop', { ref }),
    restart: (ref) => invoke('instance.restart', { ref }),
    status: (ref) => invoke('instance.status', { ref }),
    logs: (ref, lines) => invoke('engine.logs', { ref, lines }),
    connection: (ref) => invoke('engine.connection', { ref }),
    changePort: (ref, port) => invoke('settings.port', { ref, port }),
    changeAccount: (ref, user, password) => invoke('settings.account', { ref, user, password }),
    autostartStatus: () => invoke('autostart.status'),
    autostartEnable: (refs) => invoke('autostart.enable', { refs }),
    autostartDisable: (refs) => invoke('autostart.disable', { refs }),
    doctor: () => invoke('doctor.run'),
    environment: () => invoke('app.environment'),
    appInfo: () => ipcRenderer.invoke('marina:app-info'),
    dataHome: () => ipcRenderer.invoke('marina:data-home'),
    changeDataHome: () => ipcRenderer.invoke('marina:data-home-change'),
    checkUpdate: (payload) => invoke('update.check', payload),
    downloadUpdate: (payload) => invoke('update.download', payload),
    openRelease: (url) => ipcRenderer.send('marina:app-open', url),
    openDownload: (file) => ipcRenderer.send('marina:app-open-file', file),
    cliInfo: () => ipcRenderer.invoke('marina:cli-info'),
    installCli: () => ipcRenderer.invoke('marina:cli-install'),
    removeCli: () => ipcRenderer.invoke('marina:cli-remove'),
    pickFile: () => ipcRenderer.invoke('marina:pick-file'),
    systemLogs: (query) => ipcRenderer.invoke('marina:system-logs', query),
    clearSystemLogs: () => ipcRenderer.invoke('marina:system-logs-clear'),
    onProgress: (callback) => {
      const listener = (_event, message) => {
        if (message?.type === 'progress') callback(message.payload);
      };
      ipcRenderer.on('marina:event', listener);
      return () => ipcRenderer.removeListener('marina:event', listener);
    },
    onLog: (callback) => {
      const listener = (_event, message) => {
        if (message?.type === 'log') callback(message.payload);
      };
      ipcRenderer.on('marina:event', listener);
      return () => ipcRenderer.removeListener('marina:event', listener);
    },
  });
}

export function exposeWindowApi(contextBridge, ipcRenderer, platform = 'darwin') {
  const send = (action) => ipcRenderer.send('marina:window', action);
  contextBridge.exposeInMainWorld('marinaWindow', {
    platform,
    minimize: () => send('minimize'),
    maximize: () => send('maximize'),
    close: () => send('close'),
  });
}

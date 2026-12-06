import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('marinaSetup', {
  init: () => ipcRenderer.invoke('marina:setup-state'),
  browse: (current) => ipcRenderer.invoke('marina:setup-browse', current),
  check: (home) => ipcRenderer.invoke('marina:setup-check', home),
  confirm: (home) => ipcRenderer.invoke('marina:setup-confirm', home),
  quit: () => ipcRenderer.invoke('marina:setup-quit'),
});

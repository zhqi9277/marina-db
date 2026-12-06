// Non-sandboxed ESM preload: Electron APIs are imported directly.
import { contextBridge, ipcRenderer } from 'electron';
import { exposeDesktopApi, exposeWindowApi } from './api.mjs';

console.log('[marina preload] loaded');
exposeDesktopApi(contextBridge, ipcRenderer);
exposeWindowApi(contextBridge, ipcRenderer, process.platform);

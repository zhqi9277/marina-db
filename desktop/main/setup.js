// First-launch data directory window and the "change data directory" flow.
// The path is shown in full and stays editable, so people can paste a path
// instead of clicking through the native picker.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultDataHome, expandPathText, hasRuntimeData, validateHome, withAppFolder } from './home.js';

const MAIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const PAGE_FILE = path.join(MAIN_DIR, 'setup.html');
const PRELOAD_FILE = path.join(MAIN_DIR, 'setup-preload.mjs');

/**
 * Opens the data directory window and resolves with the chosen path, or null
 * when the user quits or closes the window.
 */
export function askDataHome({
  electron,
  mode = 'first',
  defaultHome = defaultDataHome(),
  currentHome = null,
  legacyHome = null,
  bundleRoot = null,
  parent = null,
  icon = null,
  dev = false,
} = {}) {
  const { BrowserWindow, dialog, ipcMain } = electron;
  const start = currentHome || defaultHome;
  const window = new BrowserWindow({
    width: 720,
    height: 566,
    minWidth: 640,
    minHeight: 520,
    title: 'Marina',
    show: false,
    parent: parent || undefined,
    modal: Boolean(parent),
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: PRELOAD_FILE,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      devTools: Boolean(dev),
    },
  });

  let settled = false;
  let resolveChoice;
  const choice = new Promise((resolve) => {
    resolveChoice = resolve;
  });

  const channels = [
    'marina:setup-state',
    'marina:setup-browse',
    'marina:setup-check',
    'marina:setup-confirm',
    'marina:setup-quit',
  ];

  function cleanup() {
    for (const channel of channels) ipcMain.removeHandler(channel);
  }

  function finish(home) {
    if (settled) return;
    settled = true;
    resolveChoice(home);
    if (!window.isDestroyed()) window.close();
  }

  function localized() {
    return String(electron.app.getLocale?.() || '').toLowerCase().startsWith('zh');
  }

  ipcMain.handle('marina:setup-state', () => ({
    mode,
    current: start,
    defaultHome,
    legacy: Boolean(legacyHome && hasRuntimeData(legacyHome)),
    zh: localized(),
    platform: process.platform,
  }));

  ipcMain.handle('marina:setup-browse', async (_event, current) => {
    const picked = await dialog.showOpenDialog(window, {
      title: localized() ? '选择上级文件夹' : 'Choose a parent folder',
      defaultPath: path.isAbsolute(String(current || '')) ? path.dirname(String(current)) : undefined,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (picked.canceled || !picked.filePaths?.length) return null;
    return withAppFolder(picked.filePaths[0]);
  });

  ipcMain.handle('marina:setup-check', (_event, home) => validateHome(expandPathText(home), { bundleRoot }));

  ipcMain.handle('marina:setup-confirm', (_event, home) => {
    const result = validateHome(expandPathText(home), { bundleRoot });
    if (!result.ok) return { ok: false, reason: result.reason };
    try {
      fs.mkdirSync(result.path, { recursive: true });
    } catch (error) {
      return { ok: false, reason: 'unwritable', message: error.message };
    }
    finish(result.path);
    return { ok: true, path: result.path };
  });

  ipcMain.handle('marina:setup-quit', () => {
    finish(null);
    return { ok: true };
  });

  window.on('closed', () => {
    cleanup();
    if (!settled) {
      settled = true;
      resolveChoice(null);
    }
  });

  window.once('ready-to-show', () => {
    window.show();
    window.focus();
  });

  window.loadFile(PAGE_FILE).catch((error) => {
    console.error(`[marina setup] failed to load window: ${error.message}`);
    finish(null);
  });

  return choice;
}

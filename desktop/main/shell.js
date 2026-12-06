import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { registerIpc } from './backend.js';
import { contentSecurityPolicyHeader } from './csp.js';
import { askDataHome } from './setup.js';
import { defaultDataHome, readStoredConfig, writeStoredHome } from './home.js';
import { readChangelog } from '../../src/about.js';
import {
  installLauncher, launcherDirs, launcherStatus, removeLauncher,
} from '../core/cli.js';
import { loginShellPath, pathCommand, shellRcFile } from '../core/shellenv.js';
import { systemLog } from '../../src/core/systemlog.js';

const EXTERNAL_PROTOCOLS = new Set(['http:', 'https:']);
const PROJECT_URL = 'https://github.com/zhqi9277/marina-db';
const DESKTOP_CHANGELOG = fileURLToPath(new URL('../CHANGELOG.md', import.meta.url));
const execFileAsync = promisify(execFile);

export function windowOptions({ preload, dev = false, icon, platform = process.platform } = {}) {
  return {
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    title: 'Marina',
    show: false,
    ...(platform === 'darwin'
      ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 18, y: 14 } }
      : { frame: false }),
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      devTools: Boolean(dev),
    },
  };
}

export function externalWindowOptions({ dev = false } = {}) {
  return {
    width: 1100,
    height: 760,
    title: 'Marina',
    show: false,
    webPreferences: {
      preload: undefined,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: Boolean(dev),
    },
  };
}

export function trayMenu({ show, quit }) {
  return [
    { label: '显示 Marina', click: show },
    { type: 'separator' },
    { label: '退出 Marina', click: quit },
  ];
}

export function isAppUrl(candidate, appUrl) {
  try {
    const next = new URL(candidate);
    const current = new URL(appUrl);
    if (current.protocol === 'file:' || next.protocol === 'file:') {
      return next.protocol === current.protocol
        && next.pathname === current.pathname
        && next.search === current.search
        && next.hash.startsWith(current.hash);
    }
    return next.origin === current.origin;
  } catch {
    return candidate === appUrl;
  }
}

export function externalTarget(url) {
  try {
    const parsed = new URL(url);
    return EXTERNAL_PROTOCOLS.has(parsed.protocol) ? url : null;
  } catch {
    return null;
  }
}

export function resolveUiEntry({ resourcesPath, mainDir, exists = fs.existsSync } = {}) {
  if (resourcesPath) {
    const packaged = path.join(resourcesPath, 'ui', 'index.html');
    if (exists(packaged)) return packaged;
  }
  return path.resolve(mainDir, '..', 'ui', 'dist', 'index.html');
}

export async function createShell({
  electron, backend, uiFile, preload, icon = null, devUrl = null, lock, home = null, cliPath = null,
}) {
  console.log('[marina] createShell');
  const { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, session, shell, Tray } = electron;

  if (lock === false || (lock === undefined && !app.requestSingleInstanceLock())) {
    app.quit();
    return { started: false };
  }

  const forwardProgress = registerIpc(ipcMain, backend);
  const entryUrl = devUrl || pathToFileURL(uiFile).href;
  const externalWindows = new Set();
  const downloadDir = path.join(app.getPath('downloads'), 'Marina');
  const cliDir = launcherDirs({ platform: process.platform })[0];
  const cliExe = process.env.APPIMAGE || app.getPath('exe');
  const cliScript = process.resourcesPath ? path.join(process.resourcesPath, 'bin', 'marina.js') : null;
  let shellPath = null;
  const cliPathValue = () => {
    if (cliPath) return Promise.resolve(cliPath());
    if (!shellPath) shellPath = loginShellPath();
    return shellPath;
  };
  let mainWindow = null;
  let tray = null;
  let quitting = false;

  async function addUserPath(dir) {
    const entries = (process.env.PATH || '').split(';').filter(Boolean);
    if (entries.some((entry) => path.resolve(entry) === path.resolve(dir))) return false;
    const quoted = dir.replace(/'/g, "''");
    const script = [
      `$dir='${quoted}'`,
      "$current=[Environment]::GetEnvironmentVariable('Path','User')",
      "if ($null -eq $current) { $current='' }",
      `if ($current.Split(';') -notcontains $dir) { [Environment]::SetEnvironmentVariable('Path', ($current.TrimEnd(';') + ';' + $dir).TrimStart(';'), 'User') }`,
    ].join('; ');
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 15000 });
    return true;
  }

  ipcMain.handle('marina:pick-file', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Choose a database package',
      properties: ['openFile'],
      filters: [{ name: 'Database packages', extensions: ['tar.gz', 'tgz', 'tar.xz', 'txz', 'zip'] }],
    });
    if (result.canceled || !result.filePaths?.length) return null;
    return result.filePaths[0];
  });

  async function cliStatus() {
    return {
      ...launcherStatus({
        platform: process.platform,
        dir: cliDir,
        exe: cliExe,
        pathValue: await cliPathValue(),
        marinaHome: home || null,
      }),
      available: Boolean(cliScript && fs.existsSync(cliScript)),
      exe: cliExe,
      script: cliScript,
      marinaHome: home || null,
      platform: process.platform,
      rcFile: shellRcFile({ platform: process.platform }),
      pathFix: pathCommand({ platform: process.platform, dir: cliDir }),
    };
  }

  ipcMain.handle('marina:cli-info', () => cliStatus());

  ipcMain.handle('marina:cli-install', async () => {
    if (!cliScript || !fs.existsSync(cliScript)) throw new Error('This build does not include the marina CLI.');
    const result = installLauncher({
      platform: process.platform,
      dir: cliDir,
      exe: cliExe,
      script: cliScript,
      marinaHome: home || null,
    });
    const pathUpdated = process.platform === 'win32' ? await addUserPath(cliDir) : false;
    const status = await cliStatus();
    return {
      ...result,
      // the installer updates the user PATH, which the running process cannot see
      onPath: pathUpdated || status.onPath,
      pathUpdated,
      rcFile: status.rcFile,
      pathFix: status.pathFix,
    };
  });

  ipcMain.handle('marina:cli-remove', () => removeLauncher({ platform: process.platform, dir: cliDir }));

  ipcMain.handle('marina:app-info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron || null,
    chrome: process.versions.chrome || null,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged === true,
    releasePage: `${PROJECT_URL}/releases`,
    downloadDir,
    changelog: readChangelog({ file: DESKTOP_CHANGELOG }),
  }));

  ipcMain.handle('marina:data-home', () => ({
    home: home || null,
    defaultHome: defaultDataHome(),
    packaged: app.isPackaged === true,
    overridden: Boolean(process.env.MARINA_HOME),
    pendingFrom: readStoredConfig(app.getPath('userData')).pendingFrom ?? null,
  }));

  // Moving the directory needs the worker stopped, so the new path is stored
  // with a `pendingFrom` marker and the next boot migrates the data.
  ipcMain.handle('marina:data-home-change', async (event) => {
    if (!app.isPackaged || !home) return { changed: false, reason: 'unavailable' };
    if (process.env.MARINA_HOME) return { changed: false, reason: 'override' };
    const parent = BrowserWindow.fromWebContents(event.sender);
    const target = await askDataHome({
      electron,
      mode: 'relocate',
      defaultHome: defaultDataHome(),
      currentHome: home,
      parent,
      bundleRoot: process.resourcesPath,
      icon,
      dev: Boolean(devUrl),
    });
    if (!target || path.resolve(target) === path.resolve(home)) return { changed: false };
    writeStoredHome(app.getPath('userData'), target, { pendingFrom: home });
    console.log(`[marina] data directory will move to ${target}`);
    app.relaunch();
    app.exit(0);
    return { changed: true };
  });

  ipcMain.on('marina:app-open', (_event, url) => {
    let target;
    try {
      target = new URL(String(url));
    } catch {
      return;
    }
    if (target.origin !== 'https://github.com' || !target.pathname.startsWith('/zhqi9277/marina-db')) return;
    openExternalWindow(target.href);
  });

  ipcMain.on('marina:app-open-file', (_event, file) => {
    const target = path.resolve(String(file));
    if (path.dirname(target) !== path.resolve(downloadDir) || !fs.existsSync(target)) return;
    Promise.resolve(shell.openPath(target)).catch((error) => {
      console.log(`[marina update] could not open ${target}: ${error.message}`);
    });
  });

  ipcMain.on('marina:window', (_event, action) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') mainWindow.close();
  });

  if (devUrl) {
    const devOrigin = new URL(devUrl).origin;
    const policy = contentSecurityPolicyHeader({ dev: true });
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      if (!details.url?.startsWith(devOrigin)) {
        callback({ responseHeaders: details.responseHeaders });
        return;
      }
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [policy],
        },
      });
    });
  }

  function openExternalWindow(url) {
    const target = externalTarget(url);
    if (!target) return null;
    const existing = [...externalWindows].find(
      (item) => !item.isDestroyed() && item.webContents.getURL?.() === target,
    );
    if (existing) {
      existing.show();
      existing.focus();
      return existing;
    }

    const window = new BrowserWindow(externalWindowOptions({ dev: Boolean(devUrl) }));
    externalWindows.add(window);
    window.show();
    window.once('ready-to-show', () => window.show());
    window.on('closed', () => externalWindows.delete(window));
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if ((input.alt || input.meta) && input.key === 'ArrowLeft') {
        event.preventDefault();
        window.webContents.goBack();
      } else if ((input.alt || input.meta) && input.key === 'ArrowRight') {
        event.preventDefault();
        window.webContents.goForward();
      } else if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
        event.preventDefault();
        window.reload();
      } else if (input.key === 'Escape') {
        event.preventDefault();
        window.close();
      }
    });
    window.loadURL(target).then(() => {
      if (!window.isDestroyed()) {
        window.show();
        window.focus();
      }
    });
    return window;
  }

  async function show() {
    if (quitting) return null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      return mainWindow;
    }

    const window = new BrowserWindow(windowOptions({ preload, dev: Boolean(devUrl), icon }));
    mainWindow = window;
    window.show();
    console.log('[marina] window created and shown');
    const stopForwarding = forwardProgress(window.webContents);

    window.webContents.on('will-navigate', (event, url) => {
      if (isAppUrl(url, entryUrl)) return;
      event.preventDefault();
      openExternalWindow(url);
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      openExternalWindow(url);
      return { action: 'deny' };
    });
    window.webContents.on('console-message', (event) => {
      const { level = 'info', message = '' } = event || {};
      systemLog.push({ level, source: 'renderer', message });
    });
    window.webContents.on('preload-error', (_event, preloadPath, error) => {
      console.log(`[marina preload error] ${preloadPath}: ${error.message}`);
    });
    window.webContents.on('did-finish-load', () => {
      window.webContents.executeJavaScript('typeof window.marinaDesktop').then((value) => {
        console.log(`[marina] desktop bridge: ${value}`);
      });
    });

    window.on('close', (event) => {
      if (quitting) return;
      event.preventDefault();
      window.hide();
    });
    window.on('closed', () => {
      stopForwarding();
      if (mainWindow === window) mainWindow = null;
    });
    const reveal = () => {
      if (!window.isDestroyed()) {
        window.show();
        window.focus();
      }
    };
    window.once('ready-to-show', reveal);
    window.once('did-finish-load', reveal);

    if (devUrl) await window.loadURL(devUrl);
    else await window.loadFile(uiFile);
    console.log(`[marina] ui loaded: ${uiFile}`);
    reveal();
    return window;
  }

  function quit() {
    quitting = true;
    app.quit();
  }

  function createTray() {
    let image = icon ? nativeImage.createFromPath(icon) : nativeImage.createEmpty();
    if (image && typeof image.resize === 'function') {
      image = image.resize({ width: 16, height: 16 });
    }
    tray = new Tray(image);
    tray.setToolTip('Marina');
    tray.setContextMenu(Menu.buildFromTemplate(trayMenu({ show, quit })));
    tray.on('double-click', show);
  }

  app.on('second-instance', () => { show(); });
  app.on('activate', () => { show(); });
  app.on('before-quit', () => {
    quitting = true;
    tray?.destroy?.();
    for (const window of externalWindows) {
      if (!window.isDestroyed()) window.destroy();
    }
    externalWindows.clear();
    backend.dispose();
  });
  app.on('window-all-closed', (event) => {
    if (!quitting && tray) event.preventDefault();
  });

  const window = await show();
  createTray();

  return {
    started: true,
    show,
    quit,
    getWindow: () => mainWindow,
    getTray: () => tray,
    getExternalWindows: () => [...externalWindows],
    initialWindow: window,
  };
}

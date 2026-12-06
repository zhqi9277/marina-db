import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as electron from 'electron';
import { createBackend } from './backend.js';
import { createShell, resolveUiEntry } from './shell.js';
import { captureConsole, systemLog } from '../../src/core/systemlog.js';

captureConsole(systemLog, 'main');

const mainDir = path.dirname(fileURLToPath(import.meta.url));
const uiFile = resolveUiEntry({ resourcesPath: process.resourcesPath, mainDir });
const preload = path.resolve(mainDir, '..', 'preload', 'index.mjs');
const icon = path.resolve(mainDir, '..', '..', 'assets', 'logo.png');
console.log('[marina] main boot');
const gotLock = electron.app.requestSingleInstanceLock();
console.log(`[marina] single instance lock: ${gotLock}`);

function resolveHome() {
  if (process.env.MARINA_HOME) return process.env.MARINA_HOME;
  if (process.platform !== 'win32') return undefined;
  try {
    return fs.readFileSync(path.join(process.resourcesPath, 'data-dir.txt'), 'utf8').trim() || undefined;
  } catch {
    return undefined;
  }
}

if (gotLock) {
  const start = async () => {
    console.log('[marina] app ready');
    const home = resolveHome();
    const backend = await createBackend({ home });
    console.log('[marina] backend ready');

    await createShell({
      electron,
      backend,
      uiFile,
      preload,
      icon,
      lock: gotLock,
      home,
      devUrl: process.env.MARINA_UI_DEV_URL || null,
    });
    console.log('[marina] shell ready');
  };

  if (electron.app.isReady()) start();
  else electron.app.once('ready', start);
} else {
  electron.app.quit();
}

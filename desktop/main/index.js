import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as electron from 'electron';
import { createBackend } from './backend.js';
import { createShell, resolveUiEntry } from './shell.js';
import { askDataHome } from './setup.js';
import {
  defaultDataHome, hasRuntimeData, legacyDataHome, readStoredConfig, readStoredHome, writeStoredHome,
} from './home.js';
import { captureConsole, systemLog } from '../../src/core/systemlog.js';

captureConsole(systemLog, 'main');

const mainDir = path.dirname(fileURLToPath(import.meta.url));
const uiFile = resolveUiEntry({ resourcesPath: process.resourcesPath, mainDir });
const preload = path.resolve(mainDir, '..', 'preload', 'index.mjs');
const icon = path.resolve(mainDir, '..', '..', 'assets', 'logo.png');
console.log('[marina] main boot');
const gotLock = electron.app.requestSingleInstanceLock();
console.log(`[marina] single instance lock: ${gotLock}`);

// explicit choices win: MARINA_HOME, a directory changed from the About page,
// the Windows installer page, then a folder picked on first launch
function explicitHome() {
  if (process.env.MARINA_HOME) return process.env.MARINA_HOME;
  const stored = readStoredHome(electron.app.getPath('userData'));
  if (stored) return stored;
  if (process.platform === 'win32') {
    try {
      const custom = fs.readFileSync(path.join(process.resourcesPath, 'data-dir.txt'), 'utf8').trim();
      if (custom) return custom;
    } catch {
      // no installer-provided data dir
    }
  }
  return null;
}

async function pickDataHome() {
  const explicit = explicitHome();
  if (explicit) return explicit;
  if (!electron.app.isPackaged) return undefined;

  const fallback = defaultDataHome();
  const home = await askDataHome({
    electron,
    mode: 'first',
    defaultHome: fallback,
    legacyHome: legacyDataHome(),
    bundleRoot: process.resourcesPath,
    icon,
    dev: Boolean(process.env.MARINA_UI_DEV_URL),
  });
  if (!home) return null;
  writeStoredHome(electron.app.getPath('userData'), home);
  console.log(`[marina] data directory chosen: ${home}`);
  return home;
}

// A runtime root that still holds data and has to follow the chosen directory:
// an explicit relocation from the About page, or a pre-split build's bundle.
function migrationSource(home) {
  if (!electron.app.isPackaged || !home) return null;
  const { pendingFrom } = readStoredConfig(electron.app.getPath('userData'));
  if (pendingFrom && path.resolve(pendingFrom) !== path.resolve(home) && hasRuntimeData(pendingFrom)) {
    return pendingFrom;
  }
  const bundle = legacyDataHome();
  if (bundle && path.resolve(bundle) !== path.resolve(home) && hasRuntimeData(bundle)) return bundle;
  return null;
}

if (gotLock) {
  const start = async () => {
    console.log('[marina] app ready');
    const home = await pickDataHome();
    if (home === null) {
      electron.app.quit();
      return;
    }
    const userData = electron.app.getPath('userData');
    const pending = readStoredConfig(userData).pendingFrom;
    if (pending && home && !hasRuntimeData(pending)) writeStoredHome(userData, home);
    const backend = await createBackend({ home, legacyHome: migrationSource(home) });
    backend.on('runtime.migrated', (result) => {
      if (!home || result?.failed?.length || result?.reason === 'error') return;
      if (!readStoredConfig(userData).pendingFrom) return;
      writeStoredHome(userData, home);
      console.log(`[marina] data moved to ${home}`);
    });
    console.log(`[marina] runtime home: ${home ?? 'checkout runtime'}`);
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

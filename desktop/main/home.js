// Where the desktop app keeps engines, data and generated config.
// Packaged builds must not write inside the app bundle: replacing the app on
// update would delete every managed database with it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function defaultDataHome({ platform = process.platform, home = os.homedir(), env = process.env } = {}) {
  if (platform === 'win32') {
    const base = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return path.join(base, 'Marina');
  }
  if (platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'Marina');
  }
  const base = env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  return path.join(base, 'marina');
}

/** Runtime root shipped inside older builds (0.1.x kept data in the bundle). */
export function legacyDataHome({ resourcesPath = process.resourcesPath } = {}) {
  return resourcesPath ? path.join(resourcesPath, 'runtime') : null;
}

/** Folder Marina owns, appended when a user picks a parent directory. */
export const APP_FOLDER = 'Marina';

/** Remembers a data directory the user picked on first launch. */
export function configFile(userData) {
  return path.join(userData, 'config.json');
}

/** `pendingFrom` marks a directory whose data still has to be moved here. */
export function readStoredConfig(userData) {
  try {
    const raw = JSON.parse(fs.readFileSync(configFile(userData), 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function readStoredHome(userData) {
  const { dataHome } = readStoredConfig(userData);
  return typeof dataHome === 'string' && dataHome ? dataHome : null;
}

export function writeStoredHome(userData, dataHome, { pendingFrom = null } = {}) {
  fs.mkdirSync(userData, { recursive: true });
  const file = configFile(userData);
  const config = pendingFrom ? { dataHome, pendingFrom } : { dataHome };
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  return file;
}

/**
 * The picker returns a parent folder; Marina always lives in its own folder so
 * uninstalling or clearing the folder never mixes with unrelated files.
 */
export function withAppFolder(picked, { folder = APP_FOLDER } = {}) {
  const target = String(picked ?? '').trim();
  if (!target) return null;
  return path.basename(target).toLowerCase() === folder.toLowerCase()
    ? target
    : path.join(target, folder);
}

/** Lets people paste `~/…` or drag a path with stray whitespace/quotes. */
export function expandPathText(input, { home = os.homedir(), platform = process.platform } = {}) {
  let text = String(input ?? '').trim();
  if (text.length > 1 && (text.startsWith('"') && text.endsWith('"') || text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1).trim();
  }
  if (platform === 'win32') return text;
  if (text === '~') return home;
  if (text.startsWith('~/')) return path.join(home, text.slice(2));
  return text;
}

function isInside(child, root) {
  const target = path.resolve(child);
  const base = path.resolve(root);
  return target === base || target.startsWith(`${base}${path.sep}`);
}

function nearestExisting(target) {
  let probe = target;
  for (;;) {
    if (fs.existsSync(probe)) return probe;
    const parent = path.dirname(probe);
    if (parent === probe) return probe;
    probe = parent;
  }
}

/** Everything the setup window needs to describe a candidate directory. */
export function inspectHome(home, { bundleRoot = null } = {}) {
  const target = path.resolve(home);
  const exists = fs.existsSync(target);
  const directory = exists ? fs.statSync(target).isDirectory() : true;
  let entries = 0;
  if (exists && directory) {
    try {
      entries = fs.readdirSync(target).length;
    } catch {
      entries = 0;
    }
  }
  let writable = false;
  if (directory) {
    try {
      fs.accessSync(nearestExisting(target), fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }
  }
  return {
    path: target,
    exists,
    directory,
    initialized: hasRuntimeData(target),
    entries,
    writable,
    insideBundle: bundleRoot ? isInside(target, bundleRoot) : false,
  };
}

/**
 * Rejects a typed path only when it cannot work; `reason` is rendered as one of
 * the setup window's inline messages.
 */
export function validateHome(home, { bundleRoot = null } = {}) {
  const text = String(home ?? '').trim();
  if (!text) return { ok: false, reason: 'empty', path: '' };
  if (!path.isAbsolute(text)) return { ok: false, reason: 'relative', path: text };
  const info = inspectHome(text, { bundleRoot });
  if (info.insideBundle) return { ok: false, reason: 'inside-app', ...info };
  if (!info.directory) return { ok: false, reason: 'not-a-directory', ...info };
  if (!info.writable) return { ok: false, reason: 'unwritable', ...info };
  return { ok: true, ...info };
}

/** A directory that already holds a managed runtime, not just stray files. */
export function hasRuntimeData(home) {
  if (!home) return false;
  try {
    if (fs.existsSync(path.join(home, 'state.json'))) return true;
    return ['engines', 'data'].some((name) => {
      const dir = path.join(home, name);
      return fs.existsSync(dir) && fs.readdirSync(dir).length > 0;
    });
  } catch {
    return false;
  }
}

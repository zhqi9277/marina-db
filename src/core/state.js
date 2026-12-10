// Persistent user state: active version per engine, ports, settings.
import fs from 'node:fs';
import path from 'node:path';
import { dirs } from './paths.js';

const FILE = path.join(dirs.root, 'state.json');
const LOCK = path.join(dirs.root, 'state.lock');
const DEFAULTS = { version: 1, active: {}, selected: {}, ports: {}, settings: { accounts: {}, instanceAccounts: {}, autostart: [], java: null } };

function objectOf(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

// ------------------------------------------------------------------ locking --
// Every read-modify-write goes through mutate(): two CLI/TUI processes updating
// different keys would otherwise overwrite each other with a stale snapshot.

function envNumber(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// read on every acquire — tests (and users) can tune them per process
function lockTimeout() {
  return envNumber('MARINA_STATE_LOCK_TIMEOUT', 2000);
}

function lockStale() {
  return envNumber('MARINA_STATE_LOCK_STALE', 10000);
}

/** synchronous sleep without busy-spinning (no async in the state API) */
function sleepSync(ms) {
  const flag = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(flag, 0, 0, ms);
}

function ownerAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

/** mkdir is atomic: acquire `<root>/state.lock`, reclaim stale locks, return release */
function acquireLock() {
  const timeout = lockTimeout();
  const stale = lockStale();
  const started = Date.now();
  fs.mkdirSync(dirs.root, { recursive: true });
  for (;;) {
    try {
      fs.mkdirSync(LOCK);
      try { fs.writeFileSync(path.join(LOCK, 'pid'), String(process.pid)); } catch {}
      return () => {
        try { fs.rmSync(LOCK, { recursive: true, force: true }); } catch {}
      };
    } catch (e) {
      // Windows 上并发 mkdir 的失败方有时拿到 EPERM/EACCES 而不是 EEXIST；
      // 只有锁目录确实存在时才算争用，否则照原样抛出。
      const contended = e.code === 'EEXIST'
        || ((e.code === 'EPERM' || e.code === 'EACCES') && fs.existsSync(LOCK));
      if (!contended) throw e;
    }

    let stat = null;
    try {
      stat = fs.statSync(LOCK);
    } catch {
      continue; // released between mkdir and stat — try again immediately
    }
    let owner = null;
    try {
      owner = Number(fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').trim());
    } catch {}
    const age = Date.now() - stat.mtimeMs;
    const hasOwner = Number.isFinite(owner) && owner > 0;
    const dead = hasOwner && !ownerAlive(owner);
    // A pid file is written right after mkdir; if it is still missing after a
    // grace period the creator died in between. An aged lock "owned" by this
    // very pid is a leftover from a previous run (pids get reused) — but a fresh
    // one is treated as held so a nested/second writer still times out.
    const ownerless = !hasOwner && age > 200;
    const ownLeftover = hasOwner && owner === process.pid && age > 200;
    if (dead || ownerless || ownLeftover || age > stale) {
      // re-check before removing so a lock that was just recreated is not stolen
      try {
        const now = fs.statSync(LOCK);
        if (now.mtimeMs !== stat.mtimeMs) continue;
        fs.rmSync(LOCK, { recursive: true, force: true });
      } catch {}
      continue;
    }
    if (Date.now() - started >= timeout) {
      const held = Number.isFinite(owner) && owner > 0 ? ` (held by pid ${owner})` : '';
      throw new Error(`state.lock timeout after ${timeout}ms${held} — remove ${LOCK} if marina crashed`);
    }
    sleepSync(5);
  }
}

/**
 * Locked read-modify-write of state.json. `fn` mutates the loaded object (or
 * returns a replacement) and the result is written atomically. Returns the
 * saved state.
 */
export function mutate(fn) {
  const release = acquireLock();
  try {
    const current = load();
    const next = fn(current);
    return save(next === undefined ? current : next);
  } finally {
    release();
  }
}

export const ACCOUNT_DEFAULTS = {
  mysql: { user: 'root', password: 'root' },
  mariadb: { user: 'root', password: 'root' },
  postgres: { user: 'postgres', password: null },
  mongodb: { user: null, password: null },
  redis: { user: null, password: null },
  memcached: { user: null, password: null },
  neo4j: { user: 'neo4j', password: 'marina1234' },
};

/** pure resolver, also used by tests */
export function resolveAccount(settings = {}, key, major) {
  const base = ACCOUNT_DEFAULTS[key] || { user: null, password: null };
  const instance = objectOf(settings.instanceAccounts?.[`${key}:${major}`]);
  const saved = { ...settings.accounts?.[key], ...instance };
  let password = saved.password !== undefined ? saved.password : base.password;
  return { user: saved.user !== undefined ? saved.user : base.user, password };
}

export function load() {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return structuredClone(DEFAULTS);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(DEFAULTS);
  const settings = objectOf(raw.settings);
  // a hand-edited or half-written file can carry null/wrong-typed sections;
  // normalize them so getActive()/portOf()/autostartList() never throw
  const active = {};
  for (const [key, value] of Object.entries(objectOf(raw.active))) {
    if (typeof value === 'string' && value) active[key] = value;
  }
  const ports = {};
  for (const [key, value] of Object.entries(objectOf(raw.ports))) {
    if (Number.isInteger(value) && value >= 1 && value <= 65535) ports[key] = value;
  }
  return {
    ...DEFAULTS,
    ...raw,
    active,
    selected: Object.fromEntries(Object.entries(objectOf(raw.selected)).filter(([, value]) => typeof value === 'string' && value)),
    ports,
    settings: {
      accounts: objectOf(settings.accounts),
      instanceAccounts: objectOf(settings.instanceAccounts),
      autostart: Array.isArray(settings.autostart) ? settings.autostart.filter((id) => typeof id === 'string') : [],
      java: normalizeJava(settings.java),
    },
  };
}

/** JVM picked for engines that need one; anything malformed means "ask again". */
function normalizeJava(value) {
  const java = objectOf(value);
  if (typeof java.home !== 'string' || !java.home) return null;
  if (!Number.isInteger(java.major) || java.major < 1) return null;
  return { major: java.major, kind: typeof java.kind === 'string' ? java.kind : 'host', home: java.home };
}

export function save(state) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  // credentials are stored in clear text — keep the file private
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, FILE);
  return state;
}

export function setActive(key, version) {
  return mutate((s) => {
    if (version) s.active[key] = version;
    else delete s.active[key];
  });
}

export function accountOf(key, major) {
  return resolveAccount(load().settings, key, major);
}

export function setAccount(key, patch, major) {
  return mutate((s) => {
    const next = { ...resolveAccount(s.settings, key, major), ...patch };
    if (major !== undefined) {
      s.settings.instanceAccounts[`${key}:${major}`] = next;
      return;
    }
    s.settings.accounts = { ...(s.settings.accounts || {}), [key]: next };
  });
}

export function autostartList() {
  return load().settings.autostart || [];
}

export function setAutostart(ids) {
  return updateAutostart(() => ids);
}

export function updateAutostart(update) {
  return mutate((s) => {
    s.settings.autostart = [...new Set(update(s.settings.autostart))].sort();
  });
}

export function getActive(key) {
  return load().active[key] || null;
}

export function selectedVersion(key, major) {
  return load().selected[`${key}:${major}`] || null;
}

export function selectVersion(key, major, version, { active = false, port = null } = {}) {
  return mutate((s) => {
    const id = `${key}:${major}`;
    if (version) s.selected[id] = version;
    else delete s.selected[id];
    if (active) {
      if (version) s.active[key] = version;
      else delete s.active[key];
    }
    if (port !== null) s.ports[id] = validatePort(port);
  });
}

export function portOf(key, major, fallback) {
  const s = load();
  return s.ports[`${key}:${major}`] ?? fallback;
}

export function javaOf() {
  return load().settings.java;
}

export function setJava(record) {
  return mutate((s) => {
    if (record) s.settings.java = record;
    else delete s.settings.java;
  });
}

export function validatePort(port) {
  const value = Number(port);
  if (!['number', 'string'].includes(typeof port) || !Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error('port must be 1..65535');
  }
  return value;
}

export function setPort(key, major, port) {
  const value = validatePort(port);
  return mutate((s) => {
    s.ports[`${key}:${major}`] = value;
  });
}

export function setting(name, fallback) {
  const s = load();
  return s.settings[name] ?? fallback;
}

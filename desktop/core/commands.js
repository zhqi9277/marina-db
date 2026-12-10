// IPC command whitelist. Every command calls the same core module as the CLI.
import { engineList, getEngine, parseRef, resolveRef } from '../../src/core/registry.js';
import { collectEngines } from '../../src/runtime/inventory.js';
import { listVersionIndexes } from '../../src/install/versions.js';
import { detectJava } from '../../src/host/java.js';
import * as installer from '../../src/install/installer.js';
import * as lifecycle from '../../src/runtime/lifecycle.js';
import * as settings from '../../src/runtime/settings.js';
import * as autostart from '../../src/runtime/autostart.js';
import { runDoctor } from '../../src/runtime/doctor.js';
import { dirs } from '../../src/core/paths.js';
import { checkDesktopUpdate, downloadAsset } from './update.js';

function commandError(code, message) {
  return Object.assign(new Error(message), { code });
}

function requireRef(value) {
  if (typeof value !== 'string' || !value.trim()) throw commandError('INVALID_ARGUMENT', 'ref is required');
  return value.trim();
}

function requireString(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw commandError('INVALID_ARGUMENT', `${field} is required`);
  return value;
}

function installedContext(ref) {
  return resolveRef(requireRef(ref)).ctx;
}

function requireContexts(refs) {
  if (!Array.isArray(refs) || !refs.length) throw commandError('INVALID_ARGUMENT', 'refs are required');
  return refs.map(installedContext);
}

function serializeEngine(source) {
  const fields = { ...source };
  delete fields.engine;
  delete fields.ctx;
  delete fields.row;
  return fields;
}

function connectionPayload(ref) {
  const { engine, ctx } = resolveRef(ref);
  return {
    ref,
    key: engine.key,
    label: engine.label,
    version: ctx.version,
    host: '127.0.0.1',
    port: ctx.port,
    endpoint: engine.endpoint?.(ctx) || null,
    command: engine.primaryClient ? `marina exec ${ref}` : null,
    account: engine.account?.(ctx) || { ...ctx.account, mode: 'unknown' },
  };
}

// one controller per running install, so the renderer can cancel a task
const installControllers = new Map();

export const COMMANDS = {
  'engines.list': async () => ({
    engines: (await collectEngines()).map(serializeEngine),
  }),

  'versions.list': async ({ keys } = {}) => {
    const selected = Array.isArray(keys) && keys.length ? keys.map((key) => getEngine(key).key) : engineList.map((engine) => engine.key);
    return { engines: await listVersionIndexes(selected) };
  },

  install: async ({ ref, port, force, file, version, use, java, taskId } = {}, emit) => {
    const key = typeof taskId === 'string' && taskId ? taskId : null;
    const controller = new AbortController();
    if (key) installControllers.set(key, controller);
    try {
      return await installer.install(requireRef(ref), {
        port,
        force,
        file,
        version,
        use,
        java,
        signal: controller.signal,
        // the renderer runs several installs at once and tags each request with
        // its own id, so progress events have to say which task they belong to
        onProgress: (event) => emit({ type: 'progress', ...event, ...(key ? { taskId: key } : {}) }),
      });
    } finally {
      if (key) installControllers.delete(key);
    }
  },

  // cancellation only takes effect between stages; the current download aborts
  'install.cancel': async ({ taskId } = {}) => {
    const controller = installControllers.get(requireString(taskId, 'taskId'));
    if (!controller) return { cancelled: false };
    controller.abort();
    return { cancelled: true };
  },

  // read-only pre-flight for the install dialog: nothing is downloaded here
  'runtime.check': async ({ ref, major } = {}) => {
    const { engine } = parseRef(requireRef(ref));
    if (!engine.runtime) return { required: null, found: [], match: null };
    const required = Number(major || engine.runtime.major);
    const probe = detectJava(required);
    return {
      required,
      found: probe.found.map((row) => ({ major: row.major, home: row.home })),
      match: probe.match,
    };
  },

  use: async ({ ref, restart } = {}) => {
    const result = await installer.use(requireRef(ref), { restart: restart === true, quiet: true });
    return { key: result.engine.key, version: result.version, previous: result.previous };
  },

  remove: async ({ ref, purge } = {}) => {
    const result = await installer.remove(requireRef(ref), { purge: purge === true });
    return { key: result.engine.key, version: result.pick.version, purged: result.purged, remaining: result.remaining };
  },

  'instance.start': async ({ ref } = {}) => lifecycle.start(installedContext(ref), { quiet: true }),
  'instance.stop': async ({ ref } = {}) => lifecycle.stop(installedContext(ref), { quiet: true }),
  'instance.restart': async ({ ref } = {}) => lifecycle.restart(installedContext(ref), { quiet: true }),
  'instance.status': async ({ ref } = {}) => lifecycle.status(installedContext(ref)),

  'engine.logs': async ({ ref, lines = 0 } = {}) => {
    const target = requireRef(ref);
    return { ref: target, lines, text: lifecycle.tailLog(installedContext(target), lines) };
  },

  'engine.connection': async ({ ref } = {}) => connectionPayload(requireRef(ref)),

  'settings.port': async ({ ref, port } = {}) => settings.changePort(installedContext(ref), port),
  'settings.account': async ({ ref, user, password } = {}) => settings.changeAccount(installedContext(ref), { user, password }),

  'autostart.status': async () => autostart.status(),
  'autostart.enable': async ({ refs } = {}) => autostart.enable(requireContexts(refs)),
  'autostart.disable': async ({ refs } = {}) => autostart.disable(requireContexts(refs)),

  'doctor.run': async () => runDoctor(),

  'app.environment': async () => ({
    runtime: dirs.root,
    node: process.version,
    platform: process.platform,
    arch: process.arch,
  }),

  'update.check': async ({ current, platform, arch } = {}) => checkDesktopUpdate({
    current: requireString(current, 'current version'),
    platform,
    arch,
  }),

  'update.download': async ({ asset, dir } = {}, emit) => {
    if (!asset || typeof asset !== 'object') throw commandError('INVALID_ARGUMENT', 'asset is required');
    const target = requireString(dir, 'download directory');
    return downloadAsset({
      asset,
      dir: target,
      onProgress: (event) => emit({ type: 'progress', label: asset.name, ...event }),
    });
  },
};

export function serializeError(error) {
  const message = error?.message || String(error);
  let code = error?.code;
  if (typeof code !== 'string' || !/^[A-Z][A-Z_]*$/.test(code)) {
    if (/unknown database|is not installed/.test(message)) code = 'NOT_INSTALLED';
    else if (/busy|conflict/.test(message)) code = 'BUSY';
    else if (/required|invalid|must be|autostart is not available/.test(message)) code = 'INVALID_ARGUMENT';
    else code = 'INTERNAL';
  }
  return { code, message };
}

export async function runCommand(name, payload = {}, emit = () => {}, commands = COMMANDS) {
  const command = commands[name];
  if (!command) throw commandError('UNKNOWN_COMMAND', `unknown command: ${name}`);
  return command(payload, emit);
}

export function request(id, name, payload = {}) {
  return { type: 'request', id, name, payload };
}

export function successResponse(id, result) {
  return { type: 'response', id, ok: true, result };
}

export function errorResponse(id, error) {
  return { type: 'response', id, ok: false, error: serializeError(error) };
}

export async function handleMessage(message, post = () => {}, commands = COMMANDS) {
  if (message?.type !== 'request') return null;
  try {
    const result = await runCommand(message.name, message.payload, (event) => {
      post({ type: 'event', name: event.type, payload: event });
    }, commands);
    return successResponse(message.id, result);
  } catch (error) {
    return errorResponse(message.id, error);
  }
}

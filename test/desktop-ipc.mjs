// M1 IPC layer: command whitelist, progress/error protocol and preload surface.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-ipc-'));
process.env.MARINA_HOME = path.join(dir, 'runtime');
process.env.MARINA_NO_SERVICE = '1';
process.env.NO_COLOR = '1';
const { COMMANDS, handleMessage, request } = await import('../desktop/core/commands.js');
const { tailLog } = await import('../src/runtime/lifecycle.js');
const { exposeDesktopApi, exposeWindowApi } = await import('../desktop/preload/api.mjs');

after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('test_m1_01_ac1_command_whitelist_matches_core_surface', () => {
  assert.deepEqual(Object.keys(COMMANDS), [
    'engines.list',
    'versions.list',
    'install',
    'install.cancel',
    'runtime.check',
    'use',
    'remove',
    'instance.start',
    'instance.stop',
    'instance.restart',
    'instance.status',
    'engine.logs',
    'engine.connection',
    'settings.port',
    'settings.account',
    'autostart.status',
    'autostart.enable',
    'autostart.disable',
    'doctor.run',
    'app.environment',
    'update.check',
    'update.download',
  ]);
});

test('test_m1_02_ac2_protocol_forwards_progress_and_errors', async () => {
  const events = [];
  const response = await handleMessage(
    request(7, 'install', { ref: 'redis' }),
    (event) => events.push(event),
    {
      install: async (_payload, emit) => {
        emit({ type: 'progress', label: 'payload.bin', percent: 50 });
        return { started: true };
      },
    },
  );
  assert.deepEqual(response, { type: 'response', id: 7, ok: true, result: { started: true } });
  assert.deepEqual(events, [{
    type: 'event',
    name: 'progress',
    payload: { type: 'progress', label: 'payload.bin', percent: 50 },
  }]);

  const missing = await handleMessage(request(8, 'nope'), () => {}, {});
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, 'UNKNOWN_COMMAND');
});

test('test_m1_03_ac3_engines_list_uses_shared_core', async () => {
  const response = await handleMessage(request(1, 'engines.list'));
  assert.equal(response.ok, true, JSON.stringify(response.error));
  assert.equal(response.result.engines.length, 9);
  assert.deepEqual(
    response.result.engines.map((row) => row.key),
    ['mysql', 'mariadb', 'postgres', 'mongodb', 'redis', 'memcached', 'qdrant', 'milvus', 'neo4j'],
  );
  assert.equal(response.result.engines[0].engine, undefined);
  assert.equal(response.result.engines[0].ctx, undefined);
  assert.equal(response.result.engines[0].row, undefined);
  assert.doesNotThrow(() => structuredClone(response.result));
});

test('test_m1_05_ac5_preload_exposes_only_named_methods', () => {
  const calls = [];
  let api;
  exposeDesktopApi(
    { exposeInMainWorld: (name, value) => { assert.equal(name, 'marinaDesktop'); api = value; } },
    {
      invoke: (_channel, message) => { calls.push(message); return message.name; },
      on: () => {},
      removeListener: () => {},
    },
  );
  assert.equal(api.start('redis'), 'instance.start');
  assert.deepEqual(calls.at(-1), { name: 'instance.start', payload: { ref: 'redis' } });
  assert.equal(api.doctor(), 'doctor.run');
  assert.equal(api.cancelInstall({ taskId: 'install-1' }), 'install.cancel');
  assert.deepEqual(calls.at(-1), { name: 'install.cancel', payload: { taskId: 'install-1' } });
  assert.deepEqual(Object.keys(api).sort(), [
    'appInfo', 'autostartDisable', 'autostartEnable', 'autostartStatus', 'cancelInstall',
    'changeAccount', 'changeDataHome',
    'changePort', 'checkUpdate', 'clearSystemLogs', 'cliInfo', 'connection', 'dataHome', 'doctor',
    'downloadUpdate', 'engines', 'environment', 'install', 'installCli', 'logs', 'onLog', 'onProgress',
    'openDownload', 'openRelease', 'pickFile', 'remove', 'removeCli', 'restart', 'runtimeCheck', 'start',
    'status', 'stop',
    'systemLogs', 'use', 'versions',
  ].sort());

  const windowCalls = [];
  let windowApi;
  exposeWindowApi(
    { exposeInMainWorld: (name, value) => { assert.equal(name, 'marinaWindow'); windowApi = value; } },
    { send: (_channel, action) => windowCalls.push(action) },
    'darwin',
  );
  assert.equal(windowApi.platform, 'darwin');
  windowApi.minimize();
  windowApi.maximize();
  windowApi.close();
  assert.deepEqual(windowCalls, ['minimize', 'maximize', 'close']);
  assert.deepEqual(Object.keys(windowApi).sort(), ['close', 'maximize', 'minimize', 'platform']);
});

test('test_m4_03_ac3_app_environment_and_update_payload_validation', async () => {
  const environment = await handleMessage(request(11, 'app.environment'));
  assert.equal(environment.ok, true);
  assert.equal(environment.result.runtime, process.env.MARINA_HOME);
  assert.equal(environment.result.platform, process.platform);
  assert.equal(typeof environment.result.node, 'string');

  const noAsset = await handleMessage(request(12, 'update.download', {}));
  assert.equal(noAsset.ok, false);
  assert.equal(noAsset.error.code, 'INVALID_ARGUMENT');

  const noVersion = await handleMessage(request(13, 'update.check', {}));
  assert.equal(noVersion.ok, false);
  assert.equal(noVersion.error.code, 'INVALID_ARGUMENT');
});

test('test_bug_43_logs_full_content', () => {
  const file = path.join(dir, 'engine.log');
  fs.writeFileSync(file, 'one\ntwo\nthree\n');
  assert.equal(tailLog({ engine: {}, logFile: file }, 0), 'one\ntwo\nthree');
  assert.equal(tailLog({ engine: {}, logFile: file }, 2), 'two\nthree');
  assert.equal(tailLog({ engine: {}, logFile: path.join(dir, 'missing.log') }, 0), '');
});

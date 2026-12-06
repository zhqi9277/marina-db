// System log: bounded ring buffer, level mapping and desktop IPC wiring.
import assert from 'node:assert/strict';
import test from 'node:test';

const {
  LOG_LEVELS, captureConsole, coreLogEvent, createLogStore, systemLog,
} = await import('../src/core/systemlog.js');
const { registerIpc } = await import('../desktop/main/backend.js');

test('system log keeps a bounded, ordered ring buffer', () => {
  const store = createLogStore({ max: 2, now: () => '2026-12-06T10:00:00.000Z' });
  store.push({ level: 'info', source: 'main', message: 'one' });
  store.push({ level: 'warn', source: 'core', message: 'two' });
  store.push({ level: 'error', source: 'core', message: 'three' });

  assert.deepEqual(store.list().entries.map((row) => row.message), ['two', 'three']);
  assert.equal(store.list().entries[0].at, '2026-12-06T10:00:00.000Z');
  assert.equal(store.entries.length, 2);
});

test('system log levels filter, limit and normalise unknown values', () => {
  const store = createLogStore();
  for (const level of ['debug', 'info', 'success', 'warn', 'error', 'bogus', 'warning']) {
    store.push({ level, source: 'core', message: level });
  }

  assert.deepEqual(store.list({ level: 'warn' }).entries.map((row) => row.message), ['warn', 'warning']);
  assert.deepEqual(store.list({ level: 'all', limit: 2 }).entries.map((row) => row.message), ['bogus', 'warning']);
  assert.equal(store.list({ level: 'bogus' }).entries.length, 0);
  assert.equal(store.entries.at(-1).level, 'warn');
  assert.equal(store.entries.at(-2).level, 'info');
  assert.deepEqual(store.list().levels, LOG_LEVELS);
});

test('system log notifies subscribers until they unsubscribe', () => {
  const store = createLogStore();
  const seen = [];
  const stop = store.subscribe((entry) => seen.push(entry.message));

  store.push({ message: 'first' });
  stop();
  store.push({ message: 'second' });

  assert.deepEqual(seen, ['first']);
  assert.equal(store.list().entries.length, 2);
});

test('core output levels map to system log levels', () => {
  const levels = {};
  for (const level of ['out', 'info', 'hint', 'ok', 'warn', 'fail', 'err']) {
    levels[level] = coreLogEvent({ level, message: level }).level;
  }

  assert.deepEqual(levels, {
    out: 'info', info: 'info', hint: 'debug', ok: 'success', warn: 'warn', fail: 'error', err: 'error',
  });
  assert.equal(coreLogEvent({ level: 'info', message: 'x' }).source, 'core');
});

test('captureConsole keeps original output and records formatted entries', () => {
  const store = createLogStore();
  const written = [];
  const fake = {
    log: (...args) => written.push(['log', ...args]),
    info: (...args) => written.push(['info', ...args]),
    debug: (...args) => written.push(['debug', ...args]),
    warn: (...args) => written.push(['warn', ...args]),
    error: (...args) => written.push(['error', ...args]),
  };

  captureConsole(store, 'core', fake);
  fake.warn('sha256 mismatch for %s', 'payload.bin');

  assert.equal(written.length, 1);
  assert.deepEqual(store.list().entries.map((row) => [row.level, row.source, row.message]), [
    ['warn', 'core', 'sha256 mismatch for payload.bin'],
  ]);
});

test('system log IPC returns filtered entries, clears the buffer and streams live entries', async () => {
  const handlers = new Map();
  const ipcMain = { handle: (channel, handler) => handlers.set(channel, handler) };
  const backend = { on: () => () => {}, invoke: async () => ({}) };
  const forward = registerIpc(ipcMain, backend);

  systemLog.clear();
  systemLog.push({ level: 'info', source: 'main', message: 'boot' });
  systemLog.push({ level: 'error', source: 'core', message: 'boom' });

  const sent = [];
  const webContents = { isDestroyed: () => false, send: (_channel, message) => sent.push(message) };
  const stop = forward(webContents);

  assert.deepEqual((await handlers.get('marina:system-logs')({}, { level: 'error' })).entries.map((row) => row.message), ['boom']);
  assert.deepEqual(sent, []);

  systemLog.push({ level: 'warn', source: 'renderer', message: 'slow paint' });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'log');
  assert.equal(sent[0].payload.level, 'warn');
  assert.equal(sent[0].payload.source, 'renderer');
  assert.equal(sent[0].payload.message, 'slow paint');

  stop();
  systemLog.push({ message: 'after unsubscribe' });
  assert.equal(sent.length, 1);

  await handlers.get('marina:system-logs-clear')();
  assert.deepEqual((await handlers.get('marina:system-logs')({}, {})).entries, []);
});

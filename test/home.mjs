// Data home outside the app bundle, plus one-time migration of legacy runtime.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const {
  defaultDataHome, expandPathText, hasRuntimeData, inspectHome, legacyDataHome,
  readStoredConfig, readStoredHome, validateHome, withAppFolder, writeStoredHome,
} = await import('../desktop/main/home.js');
const { migrateHome } = await import('../src/core/migrate.js');

function temp(t, name = 'marina-home-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('desktop data home stays outside the app bundle on every platform', () => {
  assert.equal(
    defaultDataHome({ platform: 'darwin', home: '/Users/tester', env: {} }),
    path.join('/Users/tester', 'Library', 'Application Support', 'Marina'),
  );
  assert.equal(
    defaultDataHome({ platform: 'win32', home: 'C:\\Users\\tester', env: { APPDATA: 'C:\\Users\\tester\\AppData\\Roaming' } }),
    path.join('C:\\Users\\tester\\AppData\\Roaming', 'Marina'),
  );
  assert.equal(
    defaultDataHome({ platform: 'linux', home: '/home/tester', env: {} }),
    path.join('/home/tester', '.local', 'share', 'marina'),
  );
  assert.equal(
    defaultDataHome({ platform: 'linux', home: '/home/tester', env: { XDG_DATA_HOME: '/data/xdg' } }),
    path.join('/data/xdg', 'marina'),
  );
  assert.equal(legacyDataHome({ resourcesPath: '/Applications/Marina.app/Contents/Resources' }),
    path.join('/Applications/Marina.app/Contents/Resources', 'runtime'));
  assert.equal(legacyDataHome({ resourcesPath: null }), null);
});

test('migrateHome moves a legacy runtime root into the new home', (t) => {
  const base = temp(t);
  const legacy = path.join(base, 'app', 'runtime');
  const home = path.join(base, 'user', 'Marina');
  fs.mkdirSync(path.join(legacy, 'engines', 'mysql', '8.4', '8.4.13'), { recursive: true });
  fs.mkdirSync(path.join(legacy, 'data', 'mysql', '8.4'), { recursive: true });
  fs.writeFileSync(path.join(legacy, 'state.json'), '{"version":1}');
  fs.writeFileSync(path.join(legacy, 'data', 'mysql', '8.4', 'ibdata1'), 'data');

  const result = migrateHome(legacy, home);

  assert.equal(result.migrated, true);
  assert.deepEqual(result.moved.sort(), ['data', 'engines', 'state.json']);
  assert.equal(fs.readFileSync(path.join(home, 'state.json'), 'utf8'), '{"version":1}');
  assert.equal(fs.readFileSync(path.join(home, 'data', 'mysql', '8.4', 'ibdata1'), 'utf8'), 'data');
  assert.equal(fs.existsSync(path.join(legacy, 'data')), false);
});

test('migrateHome skips an initialized destination, the same path and a missing source', (t) => {
  const base = temp(t);
  const legacy = path.join(base, 'legacy');
  const home = path.join(base, 'home');
  fs.mkdirSync(path.join(legacy, 'data'), { recursive: true });
  fs.writeFileSync(path.join(legacy, 'data', 'old'), 'old');
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(home, 'state.json'), '{}');

  assert.deepEqual(migrateHome(legacy, home), { migrated: false, reason: 'destination already initialized' });
  assert.equal(fs.existsSync(path.join(legacy, 'data', 'old')), true);
  assert.deepEqual(migrateHome(legacy, legacy), { migrated: false, reason: 'same home' });
  assert.deepEqual(migrateHome(path.join(base, 'absent'), home), { migrated: false, reason: 'legacy home missing' });
  assert.deepEqual(migrateHome(null, home), { migrated: false, reason: 'no legacy home' });
});

test('a first-launch data directory choice is persisted and initialized homes are detected', (t) => {
  const base = temp(t);
  const userData = path.join(base, 'userData');
  const home = path.join(base, 'home');

  assert.equal(readStoredHome(userData), null);
  writeStoredHome(userData, home);
  assert.equal(readStoredHome(userData), home);

  assert.equal(hasRuntimeData(home), false);
  assert.equal(hasRuntimeData(null), false);
  fs.mkdirSync(path.join(home, 'engines', 'mysql', '8.4'), { recursive: true });
  assert.equal(hasRuntimeData(home), true);
});

test('a picked parent folder gets its own Marina folder and pasted paths are accepted', () => {
  assert.equal(withAppFolder('/Users/tester/Documents'), path.join('/Users/tester/Documents', 'Marina'));
  assert.equal(withAppFolder('/Users/tester/Marina'), '/Users/tester/Marina');
  assert.equal(withAppFolder('/Users/tester/marina'), '/Users/tester/marina');
  assert.equal(withAppFolder(''), null);
  assert.equal(expandPathText('  ~/Databases  ', { home: '/Users/tester', platform: 'darwin' }), path.join('/Users/tester', 'Databases'));
  assert.equal(expandPathText('"/Users/tester/My Marina"', { home: '/Users/tester' }), '/Users/tester/My Marina');
  assert.equal(expandPathText('~/Databases', { home: 'C:\\Users\\tester', platform: 'win32' }), '~/Databases');
});

test('validateHome explains every path the setup window has to reject', (t) => {
  const base = temp(t);
  const file = path.join(base, 'file');
  fs.writeFileSync(file, 'x');
  const bundle = path.join(base, 'Marina.app', 'Contents', 'Resources');

  assert.equal(validateHome('').reason, 'empty');
  assert.equal(validateHome('relative/dir').reason, 'relative');
  assert.equal(validateHome(path.join(bundle, 'runtime'), { bundleRoot: bundle }).reason, 'inside-app');
  assert.equal(validateHome(file).reason, 'not-a-directory');

  const fresh = validateHome(path.join(base, 'Marina'));
  assert.equal(fresh.ok, true);
  assert.equal(fresh.exists, false);

  const home = path.join(base, 'used');
  fs.mkdirSync(path.join(home, 'data', 'mysql'), { recursive: true });
  fs.writeFileSync(path.join(home, 'state.json'), '{}');
  const used = inspectHome(home);
  assert.equal(used.initialized, true);
  assert.equal(used.entries, 2);
  assert.equal(validateHome(home).ok, true);
});

test('a relocation records the old directory until the move finishes', (t) => {
  const base = temp(t);
  const userData = path.join(base, 'userData');
  const before = path.join(base, 'before');
  const after = path.join(base, 'after');

  writeStoredHome(userData, after, { pendingFrom: before });
  assert.equal(readStoredHome(userData), after);
  assert.equal(readStoredConfig(userData).pendingFrom, before);

  writeStoredHome(userData, after);
  assert.equal(readStoredConfig(userData).pendingFrom, undefined);
});

// Contract tests for `marina env`: URL derivation and output formats.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-env-'));
  const home = path.join(dir, 'runtime');
  const env = { ...process.env, MARINA_HOME: home, NO_COLOR: '1' };
  const cli = (...args) => spawnSync(process.execPath, ['bin/marina.js', ...args], {
    cwd: repo, env, encoding: 'utf8', timeout: 12000,
  });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, home, cli };
}

function install(home, key, major, version, binary) {
  const bin = path.join(home, 'engines', key, major, version, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, windows ? `${binary}.exe` : binary), '', { mode: 0o755 });
}

function json(result) {
  assert.equal(result.status, 0, `${result.error || result.stderr}\n${result.stdout}`);
  return JSON.parse(result.stdout);
}

function withTwoEngines(t) {
  const ctx = fixture(t);
  install(ctx.home, 'mysql', '8.4', '8.4.1', 'mysqld');
  install(ctx.home, 'redis', '7', '7.4.1', 'redis-server');
  fs.writeFileSync(path.join(ctx.home, 'state.json'), JSON.stringify({
    version: 1,
    active: { mysql: '8.4.1', redis: '7.4.1' },
    selected: {},
    ports: { 'mysql:8.4': 3307, 'redis:7': 6380 },
    settings: {
      accounts: {},
      instanceAccounts: {
        'mysql:8.4': { user: 'root', password: 's@p:ss' },
        'redis:7': { user: null, password: '$ecret' },
      },
      autostart: [],
      java: null,
    },
  }));
  return ctx;
}

test('test_env_01_ac1_json_urls_encode_credentials_and_alias_the_first_database', (t) => {
  const { cli } = withTwoEngines(t);
  const entries = json(cli('env', '--json'));
  const byName = Object.fromEntries(entries.map((entry) => [entry.name, entry.value]));

  assert.equal(byName.MYSQL_URL, 'mysql://root:s%40p%3Ass@127.0.0.1:3307/');
  assert.equal(byName.DATABASE_URL, byName.MYSQL_URL);
  assert.equal(byName.REDIS_URL, 'redis://:%24ecret@127.0.0.1:6380');
  const mysql = entries.find((entry) => entry.name === 'MYSQL_URL');
  assert.deepEqual({ ref: mysql.ref, engine: mysql.engine }, { ref: 'mysql@8.4', engine: 'mysql' });
});

test('test_env_02_ac2_dotenv_and_table_formats', (t) => {
  const { cli } = withTwoEngines(t);
  const dotenv = cli('env', '--format', 'dotenv');
  assert.equal(dotenv.status, 0, dotenv.stderr);
  assert.equal(dotenv.stdout, [
    'MYSQL_URL="mysql://root:s%40p%3Ass@127.0.0.1:3307/"',
    'DATABASE_URL="mysql://root:s%40p%3Ass@127.0.0.1:3307/"',
    'REDIS_URL="redis://:%24ecret@127.0.0.1:6380"',
    '',
  ].join('\n'));

  const table = cli('env');
  assert.equal(table.status, 0, table.stderr);
  assert.match(table.stdout, /NAME\s+VALUE\s+REF/);
  assert.match(table.stdout, /DATABASE_URL/);
  assert.match(table.stdout, /REDIS_URL/);
});

// Contract tests for extended .marinarc services and `marina init`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { detectProject, projectServices } from '../src/core/project.js';

const repo = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';

function cli(cwd, env, ...args) {
  return spawnSync(process.execPath, [path.join(repo, 'bin/marina.js'), ...args], {
    cwd, env, encoding: 'utf8', timeout: 45000,
  });
}

function script(file, body) {
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
}

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test('test_project_01_ac1_services_parse_legacy_and_extended_forms', () => {
  assert.deepEqual(projectServices({ file: 'a', pins: { mysql: '8.4.11' } }), [{
    key: 'mysql', version: '8.4.11', port: null, start: true, init: [],
  }]);

  const extended = {
    file: 'b',
    pins: { services: {
      postgres: { version: '17', port: 5433, start: true, init: ['db/schema.sql'] },
      redis: { version: '7', start: false },
    } },
  };
  assert.deepEqual(projectServices(extended), [
    { key: 'postgres', version: '17', port: 5433, start: true, init: ['db/schema.sql'] },
    { key: 'redis', version: '7', port: null, start: false, init: [] },
  ]);

  assert.throws(() => projectServices({ file: 'c', pins: { mysql: { port: 0 } } }), /port must be a port number/);
  assert.throws(() => projectServices({ file: 'c', pins: { services: [] } }), /services must be a JSON object/);
});

test('test_project_02_ac2_init_detects_dependency_and_writes_marinarc', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-init-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { pg: '^8.0.0' } }));
  fs.mkdirSync(path.join(dir, 'db'));
  fs.writeFileSync(path.join(dir, 'db/schema.sql'), 'select 1;\n');

  const env = { ...process.env, MARINA_HOME: path.join(dir, 'runtime'), NO_COLOR: '1' };
  const first = cli(dir, env, 'init', '--json');
  assert.equal(first.status, 0, `${first.stderr}\n${first.stdout}`);
  const written = JSON.parse(fs.readFileSync(path.join(dir, '.marinarc'), 'utf8'));
  assert.deepEqual(written, { services: {
    postgres: { version: '17', start: true, init: ['db/schema.sql'] },
  } });
  assert.equal(detectProject(dir).engine, 'postgres');

  const again = cli(dir, env, 'init');
  assert.equal(again.status, 1);
  assert.match(again.stderr, /exists — use --force/);
  const forced = cli(dir, env, 'init', '--force', '--engine', 'redis', '--json');
  assert.equal(forced.status, 0, forced.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, '.marinarc'), 'utf8')), { services: {
    redis: { version: '7', start: true },
  } });
});

test('test_project_03_ac3_up_applies_port_and_runs_init_sql', { skip: windows }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-up-project-'));
  const home = path.join(dir, 'runtime');
  const bin = path.join(home, 'engines', 'mysql', '8.4', '8.4.1', 'bin');
  fs.mkdirSync(bin, { recursive: true });
  const port = await freePort();
  fs.writeFileSync(path.join(bin, 'mysqld'), [
    '#!/usr/bin/env node',
    "const fs = require('node:fs');",
    "const net = require('node:net');",
    'const argv = process.argv.slice(2);',
    'const value = (name, fallback) => {',
    '  const hit = argv.find((arg) => arg.startsWith(`--${name}=`));',
    '  return hit ? hit.slice(name.length + 3) : fallback;',
    '};',
    `const port = Number(value('port', '${port}'));`,
    "const pidFile = value('pid-file', '/tmp/marina-fake.pid');",
    "net.createServer(() => {}).listen(port, '127.0.0.1', () => fs.writeFileSync(pidFile, String(process.pid)));",
  ].join('\n'), { mode: 0o755 });
  const sqlFile = path.join(dir, 'captured.sql');
  script(path.join(bin, 'mysql'), `cat > "$MARINA_TEST_SQL"`);
  fs.mkdirSync(path.join(dir, 'db'));
  fs.writeFileSync(path.join(dir, 'db/schema.sql'), 'CREATE TABLE demo (id int);\n');
  fs.writeFileSync(path.join(dir, '.marinarc'), JSON.stringify({ services: {
    mysql: { version: '8.4.1', port, start: true, init: ['db/schema.sql'] },
  } }));

  const env = { ...process.env, MARINA_HOME: home, MARINA_TEST_SQL: sqlFile, NO_COLOR: '1' };
  t.after(() => {
    cli(dir, env, 'stop', 'mysql@8.4');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const result = cli(dir, env, 'up', '--json');
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.results[0].port, port);
  assert.equal(payload.init[0].ref, 'mysql@8.4');
  assert.match(payload.init[0].file, /db\/schema\.sql$/);
  assert.equal(fs.readFileSync(sqlFile, 'utf8'), 'CREATE TABLE demo (id int);\n');
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'state.json'), 'utf8')).ports['mysql:8.4'], port);
});

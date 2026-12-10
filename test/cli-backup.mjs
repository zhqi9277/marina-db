// Contract tests for `marina backup` / `marina restore` with fake engine tools.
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-backup-'));
  const home = path.join(dir, 'runtime');
  const env = { ...process.env, MARINA_HOME: home, NO_COLOR: '1' };
  const cli = (...args) => spawnSync(process.execPath, ['bin/marina.js', ...args], {
    cwd: repo, env, encoding: 'utf8', timeout: 12000,
  });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, home, env, cli };
}

function install(home, key, major, version, binaries) {
  const bin = path.join(home, 'engines', key, major, version, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  for (const name of binaries) fs.writeFileSync(path.join(bin, name), '', { mode: 0o755 });
  return bin;
}

function tool(bin, body) {
  fs.writeFileSync(bin, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
}

function json(result) {
  assert.equal(result.status, 0, `${result.error || result.stderr}\n${result.stdout}`);
  return JSON.parse(result.stdout);
}

test('test_backup_01_ac1_dump_tool_writes_the_backup_file', { skip: windows }, (t) => {
  const { dir, home, env, cli } = fixture(t);
  const bin = install(home, 'mysql', '8.4', '8.4.1', ['mysqld']);
  const argsFile = path.join(dir, 'dump-args.txt');
  tool(path.join(bin, 'mysqldump'), [
    'printf "%s\\n" "$@" > "$MARINA_TEST_ARGS"',
    "printf 'BACKUP SQL\\n'",
  ].join('\n'));
  env.MARINA_TEST_ARGS = argsFile;

  const file = path.join(dir, 'dump.sql');
  const result = json(cli('backup', 'mysql', file, '--json'));
  assert.equal(result.engine, 'mysql');
  assert.equal(result.ref, 'mysql@8.4');
  assert.equal(result.tool, 'mysqldump');
  assert.equal(fs.readFileSync(file, 'utf8'), 'BACKUP SQL\n');
  assert.equal(result.bytes, fs.statSync(file).size);

  const args = fs.readFileSync(argsFile, 'utf8').trim().split('\n');
  assert.deepEqual(args.slice(0, 4), ['-h', '127.0.0.1', '-P', '3306']);
  assert.deepEqual(args.slice(4, 6), ['-u', 'root']);
});

test('test_backup_02_ac2_restore_tool_receives_the_backup_contents', { skip: windows }, (t) => {
  const { dir, home, env, cli } = fixture(t);
  const bin = install(home, 'mysql', '8.4', '8.4.1', ['mysqld']);
  const argsFile = path.join(dir, 'restore-args.txt');
  const restoredFile = path.join(dir, 'restored.sql');
  tool(path.join(bin, 'mysql'), [
    'printf "%s\\n" "$@" > "$MARINA_TEST_ARGS"',
    'cat > "$MARINA_TEST_RESTORE"',
  ].join('\n'));
  env.MARINA_TEST_ARGS = argsFile;
  env.MARINA_TEST_RESTORE = restoredFile;

  const source = path.join(dir, 'source.sql');
  fs.writeFileSync(source, 'RESTORE SQL\n');
  const result = json(cli('restore', 'mysql', source, '--json'));
  assert.equal(result.engine, 'mysql');
  assert.equal(result.tool, 'mysql');
  assert.equal(fs.readFileSync(restoredFile, 'utf8'), 'RESTORE SQL\n');
  assert.match(fs.readFileSync(argsFile, 'utf8'), /-h\n127\.0\.0\.1\n-P\n3306/);
});

test('test_backup_03_ac3_unsupported_engine_and_missing_file_report_clearly', { skip: windows }, (t) => {
  const { dir, home, cli } = fixture(t);
  install(home, 'redis', '7', '7.4.1', ['redis-server']);
  const unsupported = cli('backup', 'redis', '--json');
  assert.equal(unsupported.status, 1);
  assert.match(unsupported.stderr, /Redis has no marina-managed backup or restore tool/);

  install(home, 'mysql', '8.4', '8.4.1', ['mysqld']);
  const missing = cli('restore', 'mysql', path.join(dir, 'missing.sql'));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /backup file not found/);
});

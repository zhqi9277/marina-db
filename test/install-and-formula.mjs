// Contract tests for the one-line installer and Homebrew formula generator.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { formula, tarballUrl } from '../scripts/homebrew-formula.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const installer = path.join(repo, 'scripts/install.sh');
const windows = process.platform === 'win32';

function script(file, body) {
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
}

function fixture(t, { nodeOk = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-install-'));
  const bin = path.join(dir, 'bin');
  const home = path.join(dir, 'home');
  const prefix = path.join(dir, 'prefix');
  const argsFile = path.join(dir, 'npm-args.txt');
  const npmCalled = path.join(dir, 'npm-called');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  script(path.join(bin, 'node'), nodeOk ? 'exit 0' : 'exit 1');
  script(path.join(bin, 'npm'), [
    `printf '%s\\n' "$@" > "$MARINA_TEST_ARGS"`,
    `touch "$MARINA_TEST_NPM_CALLED"`,
    'prefix=""',
    'while [ "$#" -gt 0 ]; do',
    '  case "$1" in --prefix) prefix="$2"; shift 2 ;; *) shift ;; esac',
    'done',
    'mkdir -p "$prefix/bin"',
    "printf '#!/bin/sh\\necho \"marina 0.5.1\"\\n' > \"$prefix/bin/marina\"",
    'chmod +x "$prefix/bin/marina"',
  ].join('\n'));
  const env = {
    ...process.env,
    HOME: home,
    PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    MARINA_INSTALL_PREFIX: prefix,
    MARINA_VERSION: '0.5.1',
    MARINA_TEST_ARGS: argsFile,
    MARINA_TEST_NPM_CALLED: npmCalled,
  };
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, bin, env, argsFile, npmCalled, prefix };
}

test('test_install_01_ac1_one_line_installer_uses_npm_prefix', { skip: windows }, (t) => {
  const ctx = fixture(t);
  const result = spawnSync('sh', [installer], { env: ctx.env, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
  assert.match(result.stdout, /marina 0\.5\.1/);
  assert.equal(fs.readFileSync(ctx.argsFile, 'utf8').trim().split('\n').join(' '),
    `install -g --prefix ${ctx.prefix} @zhqi9277/marina-db@0.5.1`);
  assert.equal(fs.existsSync(ctx.npmCalled), true);
});

test('test_install_02_ac2_installer_rejects_old_node_before_npm', { skip: windows }, (t) => {
  const ctx = fixture(t, { nodeOk: false });
  const result = spawnSync('sh', [installer], { env: ctx.env, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Marina needs Node\.js >= 18\.17/);
  assert.equal(fs.existsSync(ctx.npmCalled), false);
});

test('test_install_03_ac3_formula_uses_npm_tarball_and_homebrew_conventions', () => {
  const sha = 'a'.repeat(64);
  const text = formula({ version: '0.5.1', sha256: sha });
  assert.ok(text.startsWith('class Marina < Formula'));
  assert.match(text, new RegExp(`url "${tarballUrl('0.5.1').replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}"`));
  assert.match(text, new RegExp(`sha256 "${sha}"`));
  assert.match(text, /depends_on "node"/);
  assert.match(text, /system "npm", "install", "-g", "--prefix", prefix, cached_tarball/);
  assert.match(text, /assert_match "marina", shell_output/);
});

test('test_install_04_ac4_formula_rejects_invalid_version_and_checksum', () => {
  assert.throws(() => formula({ version: 'latest; echo bad', sha256: 'a'.repeat(64) }), /invalid version/);
  assert.throws(() => formula({ version: '0.5.1', sha256: 'abc' }), /sha256 must be 64 hex characters/);
  assert.throws(() => formula({ version: '0.5.1', sha256: 'a'.repeat(64), url: 'http://example.test/a.tgz' }), /must use https/);
});

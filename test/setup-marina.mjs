// Contract tests for the setup-marina composite action.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { appendGitHubFile, normalizeVersion, packageSpec } from '../.github/actions/setup-marina/scripts/setup-marina.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const actionFile = path.join(repo, '.github/actions/setup-marina/action.yml');

test('test_setup_01_ac1_action_exposes_version_input_and_output', () => {
  const action = fs.readFileSync(actionFile, 'utf8');
  assert.match(action, /using: composite/);
  assert.match(action, /version:/);
  assert.match(action, /default: latest/);
  assert.match(action, /INPUT_VERSION: \$\{\{ inputs\.version \}\}/);
  assert.match(action, /value: \$\{\{ steps\.install\.outputs\.version \}\}/);
  assert.match(action, /scripts\/setup-marina\.mjs/);
});

test('test_setup_02_ac2_version_input_is_validated_before_npm_install', () => {
  assert.equal(normalizeVersion(''), 'latest');
  assert.equal(normalizeVersion('  0.5.1  '), '0.5.1');
  assert.equal(normalizeVersion('next'), 'next');
  assert.equal(packageSpec('0.5.1'), '@zhqi9277/marina-db@0.5.1');
  assert.throws(() => normalizeVersion('latest; echo bad'), /invalid Marina version/);
  assert.throws(() => normalizeVersion('../../etc/passwd'), /invalid Marina version/);
});

test('test_setup_03_ac3_install_script_writes_github_outputs', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-setup-'));
  const output = path.join(dir, 'output');
  const pathFile = path.join(dir, 'path');
  const previousOutput = process.env.GITHUB_OUTPUT;
  const previousPath = process.env.GITHUB_PATH;
  process.env.GITHUB_OUTPUT = output;
  process.env.GITHUB_PATH = pathFile;
  t.after(() => {
    if (previousOutput === undefined) delete process.env.GITHUB_OUTPUT;
    else process.env.GITHUB_OUTPUT = previousOutput;
    if (previousPath === undefined) delete process.env.GITHUB_PATH;
    else process.env.GITHUB_PATH = previousPath;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  appendGitHubFile('GITHUB_OUTPUT', 'version=0.5.1\n');
  appendGitHubFile('GITHUB_PATH', '/tmp/marina-bin\n');
  assert.equal(fs.readFileSync(output, 'utf8'), 'version=0.5.1\n');
  assert.equal(fs.readFileSync(pathFile, 'utf8'), '/tmp/marina-bin\n');
});

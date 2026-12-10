// Contract tests for `marina completion bash|zsh|fish`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { engineList } from '../src/core/registry.js';

const repo = fileURLToPath(new URL('..', import.meta.url));

function cli(t, ...args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-completion-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return spawnSync(process.execPath, ['bin/marina.js', ...args], {
    cwd: repo,
    env: { ...process.env, MARINA_HOME: home, NO_COLOR: '1' },
    encoding: 'utf8',
    timeout: 12000,
  });
}

test('test_shell_01_ac1_three_shells_emit_completion_scripts', (t) => {
  const markers = {
    bash: 'complete -F _marina_completion marina',
    zsh: 'compdef _marina marina',
    fish: "complete -c marina -n '__fish_use_subcommand'",
  };
  for (const [shell, marker] of Object.entries(markers)) {
    const result = cli(t, 'completion', shell);
    assert.equal(result.status, 0, `${shell}: ${result.stderr}`);
    assert.match(result.stdout, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('test_shell_02_ac2_scripts_cover_commands_engines_and_flags', (t) => {
  for (const shell of ['bash', 'zsh', 'fish']) {
    const result = cli(t, 'completion', shell);
    assert.equal(result.status, 0, result.stderr);
    for (const token of ['backup', 'restore', 'env', '--format', ...engineList.map(({ key }) => key)]) {
      assert.ok(result.stdout.includes(token), `${shell} script is missing ${token}`);
    }
  }
});

test('test_shell_03_ac3_unknown_shell_reports_supported_shells', (t) => {
  const unknown = cli(t, 'completion', 'powershell');
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /unknown shell "powershell" \(supported: bash, zsh, fish\)/);

  const missing = cli(t, 'completion');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /usage: marina completion <bash\|zsh\|fish>/);
});

// Packaged desktop layout: resources/ must carry the CLI's package.json and changelog.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const builder = fs.readFileSync(path.join(repo, 'desktop', 'electron-builder.yml'), 'utf8');

test('test_bug_45_desktop_bundle_ships_package_json_and_changelog', () => {
  assert.match(builder, /from: \.\.\/package\.json\s+to: package\.json/);
  assert.match(builder, /from: \.\.\/CHANGELOG\.md\s+to: CHANGELOG\.md/);
});

test('test_bug_46_bundled_cli_reads_version_from_resources_package_json', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-resources-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const entry of ['src', 'bin']) {
    fs.cpSync(path.join(repo, entry), path.join(dir, entry), { recursive: true });
  }
  for (const file of ['package.json', 'CHANGELOG.md']) {
    fs.copyFileSync(path.join(repo, file), path.join(dir, file));
  }
  const version = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;

  const run = (...args) => spawnSync(process.execPath, [path.join(dir, 'bin', 'marina.js'), ...args], {
    cwd: dir,
    env: { ...process.env, MARINA_HOME: path.join(dir, 'runtime'), NO_COLOR: '1' },
    encoding: 'utf8',
    timeout: 15000,
  });

  const versionResult = run('--version');
  assert.equal(versionResult.status, 0, versionResult.stderr);
  assert.equal(versionResult.stdout.trim(), `marina ${version}`);

  const about = run('about', '--offline', '--json');
  assert.equal(about.status, 0, about.stderr);
  const info = JSON.parse(about.stdout);
  assert.equal(info.version, version);
  assert.equal(info.install, 'unknown');
  assert.ok(info.changelog.length > 0, 'the bundled changelog must be readable');
  assert.match(info.update.reason, /offline/);
});

// About/version surface: changelog parsing, npm update checks and the CLI commands.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  VERSION, compareVersions, installMethod, parseChangelog, checkNpmUpdate, aboutInfo, PACKAGE,
} from '../src/about.js';
import { installArgs, runUpgrade } from '../src/upgrade.js';

const repo = fileURLToPath(new URL('..', import.meta.url));

function cli(t, ...args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-about-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return spawnSync(process.execPath, ['bin/marina.js', ...args], {
    cwd: repo,
    env: { ...process.env, MARINA_HOME: path.join(home, 'runtime'), NO_COLOR: '1' },
    encoding: 'utf8',
    timeout: 15000,
  });
}

function cliJson(result) {
  assert.equal(result.status, 0, `${result.error || ''}\n${result.stderr}\n${result.stdout}`);
  return JSON.parse(result.stdout);
}

test('test_about_01_compare_versions_orders_prereleases', () => {
  const cases = [
    ['0.1.7', '0.1.6', 1],
    ['0.1.6', '0.1.7', -1],
    ['1.0.0', '1.0.0', 0],
    ['1.0.0', '1.0.1', -1],
    ['0.2.0', '0.10.0', -1],
    ['2.0.0', '10.0.0', -1],
    ['1.0.0-beta.1', '1.0.0', -1],
    ['1.0.0', '1.0.0-beta.1', 1],
    ['1.0.0-beta.2', '1.0.0-beta.11', -1],
    ['1.0.0-beta.1', '1.0.0-alpha.9', 1],
    ['v1.2.3', '1.2.3', 0],
  ];
  for (const [left, right, expected] of cases) {
    assert.equal(compareVersions(left, right), expected, `${left} vs ${right}`);
  }
  assert.throws(() => compareVersions('next', '1.0.0'), /Invalid version/);
});

test('test_about_02_parse_changelog_groups_sections_and_applies_limit', () => {
  const markdown = [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '### Added',
    '',
    '- not shipped yet',
    '',
    '## [1.2.0] - 2026-01-02',
    '',
    'Intro prose is ignored.',
    '',
    '### Added',
    '',
    '- first item',
    '  with a continuation',
    '',
    '### Fixed',
    '',
    '- second item',
    '',
    '## [1.1.0] - 2025-12-01',
    '',
    '- item without a section',
    '',
  ].join('\n');

  const entries = parseChangelog(markdown);
  assert.deepEqual(entries, [
    {
      version: '1.2.0',
      date: '2026-01-02',
      sections: [
        { title: 'Added', items: ['first item with a continuation'] },
        { title: 'Fixed', items: ['second item'] },
      ],
    },
    { version: '1.1.0', date: '2025-12-01', sections: [{ title: null, items: ['item without a section'] }] },
  ]);
  assert.deepEqual(parseChangelog(markdown, { limit: 1 }), [entries[0]]);
  assert.deepEqual(parseChangelog('no headings here'), []);
});

test('test_about_03_check_npm_update_compares_registry_version', async () => {
  const seen = [];
  const fetch = async (url) => {
    seen.push(url);
    return { ok: true, json: async () => ({ version: '0.2.0' }) };
  };
  assert.deepEqual(await checkNpmUpdate({ current: '0.1.7', fetch }), {
    current: '0.1.7',
    latest: '0.2.0',
    updateAvailable: true,
    registry: 'https://registry.npmjs.org/@zhqi9277%2Fmarina-db/latest',
    error: null,
  });
  assert.equal(seen.length, 1);

  const same = await checkNpmUpdate({ current: '0.2.0', fetch });
  assert.equal(same.updateAvailable, false);
});

test('test_about_04_check_npm_update_reports_registry_failures', async () => {
  const failed = await checkNpmUpdate({
    fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
  });
  assert.equal(failed.latest, null);
  assert.equal(failed.updateAvailable, false);
  assert.match(failed.error, /answered 503/);

  const offline = await checkNpmUpdate({
    fetch: async () => { throw Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' }); },
  });
  assert.match(offline.error, /ENOTFOUND/);
});

test('test_about_05_install_method_distinguishes_checkout_npm_and_unknown', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-install-method-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal(installMethod({ root: dir }), 'unknown');
  fs.mkdirSync(path.join(dir, '.git'));
  assert.equal(installMethod({ root: dir }), 'checkout');

  const packaged = path.join(dir, 'node_modules', '@zhqi9277', 'marina-db');
  fs.mkdirSync(packaged, { recursive: true });
  assert.equal(installMethod({ root: packaged }), 'npm');

  const bundled = path.join(dir, 'Marina.app', 'Contents', 'Resources');
  fs.mkdirSync(bundled, { recursive: true });
  fs.writeFileSync(path.join(bundled, 'app.asar'), '');
  assert.equal(installMethod({ root: bundled }), 'desktop');
});

test('test_about_06_cli_about_offline_uses_package_version_and_changelog', (t) => {
  const info = cliJson(cli(t, 'about', '--offline', '--json'));
  assert.equal(info.version, VERSION);
  assert.equal(info.package, PACKAGE);
  assert.equal(info.install, 'checkout');
  assert.equal(info.update.skipped, true);
  assert.equal(info.update.updateAvailable, false);
  assert.equal(info.changelog.length, 3);
  assert.match(info.changelog[0].version, /^\d+\.\d+\.\d+$/);
});

test('test_about_07_cli_changelog_honours_limit', (t) => {
  const entries = cliJson(cli(t, 'changelog', '--json', '--limit', '2'));
  assert.equal(entries.length, 2);
  assert.match(entries[0].version, /^\d+\.\d+\.\d+$/);
  assert.ok(entries[0].sections.length > 0);

  const text = cli(t, 'changelog', '--limit', '1');
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, new RegExp(entries[0].version.replace(/\./g, '\\.')));
});

test('test_about_08_cli_about_skips_registry_with_offline', (t) => {
  const text = cli(t, 'about', '--offline', '--limit', '1');
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /skipped \(--offline\)/);
  assert.match(text.stdout, new RegExp(`Marina ${VERSION.replace(/\./g, '\\.')}`));
});

test('test_upgrade_01_checkout_installation_points_to_marina_update', async (t) => {
  await assert.rejects(runUpgrade({}, { method: 'checkout' }), /run marina update instead/);
  const result = cli(t, 'upgrade', '--check');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /run marina update instead/);
});

test('test_upgrade_02_install_invokes_npm_for_a_newer_release', async () => {
  const calls = [];
  const update = { current: VERSION, latest: '9.9.9', updateAvailable: true, error: null };
  await runUpgrade({}, {
    method: 'npm',
    checkUpdate: async () => update,
    install: async (args) => { calls.push(args); },
  });
  assert.deepEqual(calls, [['install', '--global', '@zhqi9277/marina-db@latest']]);
  assert.deepEqual(installArgs(), ['install', '--global', '@zhqi9277/marina-db@latest']);
});

test('test_upgrade_03_up_to_date_does_not_run_npm', async () => {
  const update = { current: VERSION, latest: VERSION, updateAvailable: false, error: null };
  let installed = false;
  await runUpgrade({ check: true }, {
    method: 'npm',
    checkUpdate: async () => update,
    install: async () => { installed = true; },
  });
  await runUpgrade({}, {
    method: 'npm',
    checkUpdate: async () => update,
    install: async () => { installed = true; },
  });
  assert.equal(installed, false);
});

test('test_about_09_about_info_keeps_metadata_together', async () => {
  const info = await aboutInfo({ checkUpdate: false, limit: 1 });
  assert.equal(info.version, VERSION);
  assert.equal(info.install, 'checkout');
  assert.equal(info.changelog.length, 1);
  assert.equal(info.update.registry, 'https://registry.npmjs.org/@zhqi9277%2Fmarina-db/latest');
});

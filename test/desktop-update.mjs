// Desktop update channel: release discovery, asset choice and installer download.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkDesktopUpdate, downloadAsset, pickAsset, RELEASES_API,
} from '../desktop/core/update.js';

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function releases() {
  return [
    {
      tag_name: 'v0.1.7',
      draft: false,
      prerelease: false,
      assets: [{ name: 'marina-0.1.7.tgz', browser_download_url: 'https://example.test/cli.tgz', size: 10 }],
    },
    {
      tag_name: 'desktop-v0.1.0',
      draft: false,
      prerelease: false,
      html_url: 'https://github.com/zhqi9277/marina-db/releases/tag/desktop-v0.1.0',
      assets: [{ name: 'Marina-0.1.0-mac-arm64.dmg', browser_download_url: 'https://example.test/0.1.0.dmg', size: 10 }],
    },
    {
      tag_name: 'desktop-v0.1.2',
      draft: false,
      prerelease: false,
      html_url: 'https://github.com/zhqi9277/marina-db/releases/tag/desktop-v0.1.2',
      body: 'Fixes',
      published_at: '2026-12-06T00:00:00Z',
      assets: [
        { name: 'Marina-0.1.2-mac-x64.dmg', browser_download_url: 'https://example.test/0.1.2-x64.dmg', size: 20 },
        { name: 'Marina-0.1.2-mac-arm64.dmg', browser_download_url: 'https://example.test/0.1.2-arm64.dmg', size: 30 },
        { name: 'Marina-0.1.2-win-x64.exe', browser_download_url: 'https://example.test/0.1.2.exe', size: 40 },
        { name: 'Marina-0.1.2-linux-x64.AppImage', browser_download_url: 'https://example.test/0.1.2.AppImage', size: 50 },
      ],
    },
    {
      tag_name: 'desktop-v0.2.0',
      draft: true,
      prerelease: false,
      assets: [{ name: 'Marina-0.2.0-mac-arm64.dmg', browser_download_url: 'https://example.test/0.2.0.dmg', size: 10 }],
    },
    {
      tag_name: 'desktop-v0.3.0',
      draft: false,
      prerelease: true,
      assets: [{ name: 'Marina-0.3.0-mac-arm64.dmg', browser_download_url: 'https://example.test/0.3.0.dmg', size: 10 }],
    },
  ];
}

test('test_m4_04_ac4_update_check_picks_latest_desktop_release_and_asset', async () => {
  const seen = [];
  const fetch = async (url) => {
    seen.push(url);
    return jsonResponse(releases());
  };

  const mac = await checkDesktopUpdate({ current: '0.1.1', platform: 'darwin', arch: 'arm64', fetch });
  assert.deepEqual(seen, [RELEASES_API]);
  assert.equal(mac.latest, '0.1.2');
  assert.equal(mac.available, true);
  assert.equal(mac.release.tag, 'desktop-v0.1.2');
  assert.equal(mac.release.pageUrl, 'https://github.com/zhqi9277/marina-db/releases/tag/desktop-v0.1.2');
  assert.deepEqual(mac.asset, { name: 'Marina-0.1.2-mac-arm64.dmg', url: 'https://example.test/0.1.2-arm64.dmg', size: 30 });

  const intel = await checkDesktopUpdate({ current: '0.1.2', platform: 'darwin', arch: 'x64', fetch });
  assert.equal(intel.available, false);
  assert.equal(intel.asset.name, 'Marina-0.1.2-mac-x64.dmg');

  const windows = await checkDesktopUpdate({ current: '0.1.1', platform: 'win32', arch: 'x64', fetch });
  assert.equal(windows.asset.name, 'Marina-0.1.2-win-x64.exe');

  const linux = await checkDesktopUpdate({ current: '0.1.1', platform: 'linux', arch: 'x64', fetch });
  assert.equal(linux.asset.name, 'Marina-0.1.2-linux-x64.AppImage');
});

test('test_m4_05_ac5_update_check_degrades_on_failures_and_missing_assets', async () => {
  const failed = await checkDesktopUpdate({
    current: '0.1.1',
    fetch: async () => jsonResponse({}, 503),
  });
  assert.equal(failed.available, false);
  assert.equal(failed.latest, null);
  assert.match(failed.error, /GitHub answered 503/);

  const empty = await checkDesktopUpdate({ current: '0.1.1', fetch: async () => jsonResponse([]) });
  assert.match(empty.error, /No Marina Desktop release/);

  const noMacAsset = await checkDesktopUpdate({
    current: '0.1.1',
    platform: 'darwin',
    arch: 'arm64',
    fetch: async () => jsonResponse([{
      tag_name: 'desktop-v0.1.9', draft: false, prerelease: false,
      assets: [{ name: 'Marina-0.1.9-win-x64.exe', browser_download_url: 'https://example.test/x.exe', size: 1 }],
    }]),
  });
  assert.equal(noMacAsset.available, true);
  assert.equal(noMacAsset.asset, null);

  assert.equal(pickAsset([], {}), null);
});

test('test_m4_06_ac6_download_writes_installer_skips_complete_and_rejects_paths', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-update-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const bytes = Buffer.from('installer-bytes');
  const events = [];
  const fetch = async () => new Response(bytes, { headers: { 'content-length': String(bytes.length) } });
  const result = await downloadAsset({
    asset: { name: 'Marina-0.1.2-mac-arm64.dmg', url: 'https://example.test/app.dmg', size: bytes.length },
    dir,
    onProgress: (event) => events.push(event),
    fetch,
  });
  assert.equal(result.skipped, false);
  assert.equal(result.bytes, bytes.length);
  assert.equal(fs.readFileSync(result.file, 'utf8'), bytes.toString());
  assert.equal(events.at(-1).phase, 'done');
  assert.equal(events.at(-1).percent, 100);

  const again = await downloadAsset({
    asset: { name: 'Marina-0.1.2-mac-arm64.dmg', url: 'https://example.test/app.dmg', size: bytes.length },
    dir,
    fetch: async () => { throw new Error('the network must not be used'); },
  });
  assert.equal(again.skipped, true);

  await assert.rejects(
    downloadAsset({ asset: { name: '../escape.dmg', url: 'https://example.test/x' }, dir, fetch }),
    /plain file name/,
  );

  const truncated = await downloadAsset({
    asset: { name: 'Marina-0.1.2-mac-x64.dmg', url: 'https://example.test/x', size: 99 },
    dir,
    fetch: async () => new Response(bytes, { headers: { 'content-length': '99' } }),
  }).then(() => null, (error) => error);
  assert.match(truncated.message, /stopped at/);
  assert.equal(fs.existsSync(path.join(dir, 'Marina-0.1.2-mac-x64.dmg.part')), false);
});

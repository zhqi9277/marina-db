// Desktop update channel: releases tagged desktop-vX.Y.Z on GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { compareVersions } from '../../src/about.js';

export const RELEASES_API = 'https://api.github.com/repos/zhqi9277/marina-db/releases?per_page=30';
export const RELEASE_PAGE = 'https://github.com/zhqi9277/marina-db/releases';
export const TAG_PREFIX = 'desktop-v';

function headers() {
  return { accept: 'application/vnd.github+json', 'user-agent': 'marina-desktop' };
}

function timeoutMessage(error, timeout) {
  if (error?.name === 'TimeoutError') return `GitHub did not answer within ${timeout} ms.`;
  return error?.message || String(error);
}

export async function latestDesktopRelease({ fetch: fetchImpl = globalThis.fetch, timeout = 8000 } = {}) {
  const response = await fetchImpl(RELEASES_API, { headers: headers(), signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  const releases = await response.json();
  const candidates = (Array.isArray(releases) ? releases : []).filter(
    (release) => !release.draft && !release.prerelease && String(release.tag_name || '').startsWith(TAG_PREFIX),
  );
  if (!candidates.length) throw new Error('No Marina Desktop release has been published yet.');
  return candidates.reduce((best, item) => (
    compareVersions(item.tag_name.slice(TAG_PREFIX.length), best.tag_name.slice(TAG_PREFIX.length)) > 0 ? item : best
  ));
}

/** The installer that matches this platform and architecture, when the release carries one. */
export function pickAsset(assets, { platform = process.platform, arch = process.arch } = {}) {
  const available = (Array.isArray(assets) ? assets : []).filter(
    (asset) => typeof asset?.name === 'string' && typeof asset?.browser_download_url === 'string',
  );
  const pattern = platform === 'darwin' ? /\.dmg$/i : platform === 'win32' ? /\.exe$/i : /\.AppImage$/i;
  const matching = available.filter((asset) => pattern.test(asset.name));
  const wanted = arch === 'arm64' ? 'arm64' : 'x64';
  const chosen = matching.find((asset) => asset.name.includes(wanted))
    || matching.find((asset) => /universal/i.test(asset.name))
    || matching[0];
  return chosen ? { name: chosen.name, url: chosen.browser_download_url, size: Number(chosen.size) || 0 } : null;
}

export async function checkDesktopUpdate({
  current,
  platform = process.platform,
  arch = process.arch,
  fetch: fetchImpl = globalThis.fetch,
  timeout = 8000,
} = {}) {
  const base = { current, latest: null, available: false, release: null, asset: null, error: null };
  if (typeof current !== 'string' || !current.trim()) {
    return { ...base, error: 'The current app version is unavailable.' };
  }
  try {
    const release = await latestDesktopRelease({ fetch: fetchImpl, timeout });
    const latest = release.tag_name.slice(TAG_PREFIX.length);
    return {
      ...base,
      latest,
      available: compareVersions(latest, current) > 0,
      release: {
        tag: release.tag_name,
        pageUrl: typeof release.html_url === 'string' ? release.html_url : RELEASE_PAGE,
        notes: typeof release.body === 'string' ? release.body : '',
        publishedAt: release.published_at || null,
      },
      asset: pickAsset(release.assets, { platform, arch }),
    };
  } catch (error) {
    return { ...base, error: timeoutMessage(error, timeout) };
  }
}

export async function downloadAsset({
  asset,
  dir,
  onProgress = () => {},
  fetch: fetchImpl = globalThis.fetch,
  timeout = 120000,
} = {}) {
  if (!asset?.name || !asset?.url) throw new Error('An update asset is required.');
  const name = path.basename(asset.name);
  if (name !== asset.name) throw new Error('The update asset name is not a plain file name.');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  const expected = Number(asset.size) || 0;
  if (expected > 0 && fs.existsSync(file) && fs.statSync(file).size === expected) {
    onProgress({ phase: 'done', received: expected, total: expected, percent: 100 });
    return { file, bytes: expected, skipped: true };
  }

  const partial = file + '.part';
  const response = await fetchImpl(asset.url, {
    headers: { 'user-agent': 'marina-desktop' },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`The download answered ${response.status}.`);
  const total = Number(response.headers.get('content-length')) || expected;
  let received = 0;
  const source = Readable.fromWeb(response.body);
  source.on('data', (chunk) => {
    received += chunk.length;
    onProgress({
      phase: 'download',
      received,
      total,
      percent: total ? Math.min(100, Math.floor((received / total) * 100)) : 0,
    });
  });
  try {
    await pipeline(source, fs.createWriteStream(partial));
    if (total && received !== total) throw new Error(`The download stopped at ${received} of ${total} bytes.`);
    fs.renameSync(partial, file);
  } catch (error) {
    fs.rmSync(partial, { force: true });
    throw error;
  }
  onProgress({ phase: 'done', received, total: total || received, percent: 100 });
  return { file, bytes: received, skipped: false };
}

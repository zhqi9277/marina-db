// Version metadata shared by the CLI, the npm package and the desktop shell.
// The version itself has one source: package.json next to this file.
import fs from 'node:fs';
import path from 'node:path';
import { PROJECT_ROOT, dirs } from './core/paths.js';
import { VERSION } from './core/version.js';

export { VERSION };

export const PACKAGE = '@zhqi9277/marina-db';
export const HOMEPAGE = 'https://github.com/zhqi9277/marina-db';
export const NPM_PAGE = 'https://www.npmjs.com/package/@zhqi9277/marina-db';
export const REGISTRY = 'https://registry.npmjs.org/@zhqi9277%2Fmarina-db/latest';
export const CHANGELOG_FILE = path.join(PROJECT_ROOT, 'CHANGELOG.md');

function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(value).trim().replace(/^v/, ''));
  if (!match) throw new Error(`Invalid version "${value}".`);
  return { numbers: [Number(match[1]), Number(match[2]), Number(match[3])], prerelease: match[4] ? match[4].split('.') : [] };
}

/** Semantic version comparison: -1 when a < b, 0 when equal, 1 when a > b. */
export function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (left.numbers[i] !== right.numbers[i]) return left.numbers[i] < right.numbers[i] ? -1 : 1;
  }
  if (!left.prerelease.length || !right.prerelease.length) {
    return left.prerelease.length === right.prerelease.length ? 0 : left.prerelease.length ? -1 : 1;
  }
  for (let i = 0; i < Math.max(left.prerelease.length, right.prerelease.length); i++) {
    const p = left.prerelease[i];
    const q = right.prerelease[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const pNumeric = /^\d+$/.test(p);
    const qNumeric = /^\d+$/.test(q);
    if (pNumeric && qNumeric) return Number(p) < Number(q) ? -1 : 1;
    if (pNumeric !== qNumeric) return pNumeric ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

/** How this copy of Marina arrived: a Git checkout, an npm package, the desktop app, or unknown. */
export function installMethod({ root = PROJECT_ROOT, exists = fs.existsSync } = {}) {
  if (exists(path.join(root, '.git'))) return 'checkout';
  if (exists(path.join(root, 'app.asar')) || exists(path.join(root, 'app.asar.unpacked'))) return 'desktop';
  if (root.split(path.sep).includes('node_modules')) return 'npm';
  return 'unknown';
}

function entryHeading(line) {
  const match = /^##\s+(.+?)\s*$/.exec(line);
  if (!match) return null;
  const parts = match[1].split(/\s+[-–—]\s+/);
  const version = parts[0].trim().replace(/^\[|\]$/g, '');
  if (/^unreleased$/i.test(version)) return null;
  if (!/^\d+\.\d+\.\d+/.test(version)) return null;
  return { version: version.replace(/[,\s]+$/, ''), date: parts.length > 1 ? parts.slice(1).join(' - ').trim() : null };
}

/** Parse CHANGELOG.md into `[{ version, date, sections: [{ title, items }] }]`. */
export function parseChangelog(markdown, { limit = 0 } = {}) {
  const entries = [];
  let entry = null;
  let section = null;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (/^##\s+/.test(line)) {
      const heading = entryHeading(line);
      entry = heading ? { ...heading, sections: [] } : null;
      section = null;
      if (entry) entries.push(entry);
      continue;
    }
    if (!entry) continue;
    const subheading = /^###\s+(.+?)\s*$/.exec(line);
    if (subheading) {
      section = { title: subheading[1], items: [] };
      entry.sections.push(section);
      continue;
    }
    const bullet = /^\s*[-*]\s+(.+?)\s*$/.exec(rawLine);
    if (bullet) {
      if (!section) {
        section = { title: null, items: [] };
        entry.sections.push(section);
      }
      section.items.push(bullet[1]);
      continue;
    }
    if (section?.items.length && /^\s{2,}\S/.test(rawLine)) {
      section.items[section.items.length - 1] += ' ' + rawLine.trim();
    }
  }
  const recorded = entries.filter((item) => item.sections.some((part) => part.items.length));
  return limit > 0 ? recorded.slice(0, limit) : recorded;
}

export function readChangelog({ file = CHANGELOG_FILE, limit = 0, read = fs.readFileSync } = {}) {
  try {
    return parseChangelog(read(file, 'utf8'), { limit });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

/** Latest version published to npm, or a reason the registry could not be read. */
export async function checkNpmUpdate({
  current = VERSION,
  timeout = 5000,
  fetch: fetchImpl = globalThis.fetch,
} = {}) {
  const result = { current, latest: null, updateAvailable: false, registry: REGISTRY, error: null };
  try {
    const response = await fetchImpl(REGISTRY, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new Error(`the npm registry answered ${response.status}`);
    const body = await response.json();
    const latest = body?.version;
    parseVersion(latest);
    return { ...result, latest, updateAvailable: compareVersions(latest, current) > 0 };
  } catch (error) {
    const message = error?.name === 'TimeoutError' ? `no answer within ${timeout} ms` : error?.message || String(error);
    return { ...result, error: message };
  }
}

export async function aboutInfo({ checkUpdate = true, limit = 3, timeout, fetch: fetchImpl } = {}) {
  const method = installMethod();
  const skipped = (reason) => ({
    current: VERSION, latest: null, updateAvailable: false, registry: REGISTRY, error: null, skipped: true, reason,
  });
  return {
    name: 'Marina',
    package: PACKAGE,
    version: VERSION,
    description: 'Local database engines: install, switch and run.',
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    install: method,
    installRoot: PROJECT_ROOT,
    runtime: dirs.root,
    homepage: HOMEPAGE,
    npm: NPM_PAGE,
    update: method === 'desktop'
      ? skipped('desktop')
      : checkUpdate
        ? await checkNpmUpdate({ timeout, fetch: fetchImpl })
        : skipped('offline'),
    changelog: readChangelog({ limit }),
  };
}

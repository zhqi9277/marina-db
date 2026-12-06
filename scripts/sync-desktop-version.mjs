// Keeps the desktop app on the same version as the CLI release.
// The Release workflow bumps the root version, then calls this so both
// products share one number; the desktop changelog needs a matching leading
// entry because the About page and its test read the top section.
import fs from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
  console.error('usage: node scripts/sync-desktop-version.mjs <x.y.z>');
  process.exit(1);
}

const pkgFile = new URL('../desktop/package.json', import.meta.url);
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.version = version;
fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);

const logFile = new URL('../desktop/CHANGELOG.md', import.meta.url);
const log = fs.readFileSync(logFile, 'utf8');
if (log.includes(`## [${version}]`)) process.exit(0);

const date = new Date().toISOString().slice(0, 10);
const entry = `## [${version}] - ${date}\n\n### Changed\n\n- 与 CLI 同步发布，版本号统一为 ${version}。\n\n`;
const anchor = log.indexOf('## [');
if (anchor < 0) {
  console.error('desktop changelog has no version sections');
  process.exit(1);
}
fs.writeFileSync(logFile, log.slice(0, anchor) + entry + log.slice(anchor));

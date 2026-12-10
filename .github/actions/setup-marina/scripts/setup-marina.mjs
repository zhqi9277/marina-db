// Install the published Marina CLI without interpolating action input into a shell.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE = '@zhqi9277/marina-db';

const VERSION_RE = /^(?:latest|next|beta|canary|v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export function normalizeVersion(value = 'latest') {
  const version = String(value ?? '').trim() || 'latest';
  if (!VERSION_RE.test(version)) throw new Error(`invalid Marina version "${version}"`);
  return version;
}

export function packageSpec(version) {
  return `${PACKAGE}@${normalizeVersion(version)}`;
}

export function appendGitHubFile(name, text) {
  const file = process.env[name];
  if (file) fs.appendFileSync(file, text, 'utf8');
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', env: process.env, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited ${result.status}: ${result.stderr || ''}`.trim());
  }
  return result;
}

function main() {
  const spec = packageSpec(process.env.INPUT_VERSION);
  run('npm', ['install', '-g', spec], { stdio: 'inherit' });

  const prefix = run('npm', ['config', 'get', 'prefix']).stdout.trim();
  const bin = process.platform === 'win32' ? prefix : path.join(prefix, 'bin');
  appendGitHubFile('GITHUB_PATH', `${bin}\n`);

  const probe = spawnSync('marina', ['--version'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH || ''}` },
  });
  if (probe.status !== 0) {
    throw new Error(`marina --version failed: ${probe.stderr || probe.error || 'unknown error'}`.trim());
  }
  const version = probe.stdout.trim().replace(/^marina\s+/, '');
  appendGitHubFile('GITHUB_OUTPUT', `version=${version}\n`);
  process.stdout.write(`Installed ${PACKAGE} ${version}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();

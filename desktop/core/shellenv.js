// PATH as the user's terminal sees it. A GUI app on macOS starts with
// launchd's minimal PATH, so ~/.local/bin looks missing even when every
// terminal has it; the login shell knows the real value.
import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function mergePath(values, { platform = process.platform } = {}) {
  const separator = platform === 'win32' ? ';' : ':';
  const seen = new Set();
  const entries = [];
  for (const value of values) {
    // shells may print banners into stdout; only absolute POSIX entries are paths
    for (const line of String(value ?? '').split(/\r?\n/)) {
      for (const entry of line.split(separator)) {
        const text = entry.trim();
        if (!text || (platform !== 'win32' && !text.startsWith('/'))) continue;
        if (seen.has(text)) continue;
        seen.add(text);
        entries.push(text);
      }
    }
  }
  return entries.join(separator);
}

/** Shell startup file that carries PATH for new terminals. */
export function shellRcFile({ platform = process.platform, shell = process.env.SHELL, home = os.homedir() } = {}) {
  if (platform === 'win32') return null;
  const name = path.basename(shell || 'sh');
  if (name === 'zsh') return path.join(home, '.zshrc');
  if (name === 'bash') return path.join(home, platform === 'darwin' ? '.bash_profile' : '.bashrc');
  if (name === 'fish') return path.join(home, '.config', 'fish', 'config.fish');
  return null;
}

/** One line a user can paste into their shell startup file. */
export function pathCommand({ platform = process.platform, dir, shell = process.env.SHELL } = {}) {
  if (platform === 'win32') return `setx PATH "%PATH%;${dir}"`;
  if (path.basename(shell || 'sh') === 'fish') return `set -gx PATH "${dir}" $PATH`;
  return `export PATH="${dir}:$PATH"`;
}

/**
 * Runs the login shell so PATH includes ~/.local/bin and other profile
 * additions. Falls back to the inherited PATH when the shell cannot answer.
 */
export function loginShellPath({
  platform = process.platform,
  shell = process.env.SHELL,
  current = process.env.PATH || '',
  run = (file, args, options) => execFileAsync(file, args, { maxBuffer: 1024 * 1024, ...options }),
  timeout = 5000,
} = {}) {
  if (platform === 'win32') return Promise.resolve(current);
  const binary = shell && path.isAbsolute(shell) ? shell : '/bin/sh';
  return run(binary, ['-ilc', 'printf %s "$PATH"'], { timeout })
    .then(({ stdout }) => mergePath([stdout, current], { platform }))
    .catch(() => current);
}

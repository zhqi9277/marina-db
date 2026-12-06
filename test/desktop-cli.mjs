// Global marina launcher for desktop installs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  installLauncher, launcherDirs, launcherFile, launcherScript, launcherStatus, removeLauncher,
} from '../desktop/core/cli.js';
import {
  loginShellPath, mergePath, pathCommand, shellRcFile,
} from '../desktop/core/shellenv.js';

const posix = process.platform !== 'win32';

test('test_m5_02_ac2_launcher_script_runs_the_bundled_cli_without_the_app', () => {
  const mac = launcherScript({
    platform: 'darwin',
    exe: '/Applications/Marina.app/Contents/MacOS/Marina',
    script: '/Applications/Marina.app/Contents/Resources/bin/marina.js',
    marinaHome: '/Users/tester/.marina',
  });
  assert.match(mac, /^#!\/bin\/sh/);
  assert.match(mac, /ELECTRON_RUN_AS_NODE=1/);
  assert.match(mac, /MARINA_HOME="\/Users\/tester\/\.marina"/);
  assert.match(mac, /export ELECTRON_RUN_AS_NODE MARINA_HOME/);
  assert.match(mac, /exec "\/Applications\/Marina\.app\/Contents\/MacOS\/Marina" "\/Applications\/Marina\.app\/Contents\/Resources\/bin\/marina\.js" "\$@"/);

  const bare = launcherScript({ platform: 'linux', exe: '/opt/marina', script: '/opt/bin/marina.js' });
  assert.doesNotMatch(bare, /MARINA_HOME/);
  assert.match(bare, /export ELECTRON_RUN_AS_NODE\n/);

  const windows = launcherScript({
    platform: 'win32',
    exe: 'C:\\Program Files\\Marina\\Marina.exe',
    script: 'C:\\Program Files\\Marina\\resources\\bin\\marina.js',
    marinaHome: 'D:\\Marina',
  });
  assert.match(windows, /set "ELECTRON_RUN_AS_NODE=1"/);
  assert.match(windows, /set "MARINA_HOME=D:\\Marina"/);
  assert.match(windows, /"C:\\Program Files\\Marina\\Marina.exe" "C:\\Program Files\\Marina\\resources\\bin\\marina\.js" %\*/);
  assert.match(windows, /exit \/b %ERRORLEVEL%/);
  assert.ok(windows.includes('\r\n'));

  assert.throws(() => launcherScript({ platform: 'darwin' }), /required/);
});

test('test_m5_03_ac3_launcher_dirs_follow_the_platform', () => {
  // launcherDirs uses the host path.join, so expected values must too (Windows joins with "\").
  assert.deepEqual(launcherDirs({ platform: 'darwin', home: '/Users/tester', env: {} }), [
    path.join('/Users/tester', '.local', 'bin'),
    path.join('/Users/tester', 'bin'),
  ]);
  assert.deepEqual(launcherDirs({ platform: 'linux', home: '/home/tester', env: {} }), [
    path.join('/home/tester', '.local', 'bin'),
    path.join('/home/tester', 'bin'),
  ]);
  assert.deepEqual(launcherDirs({
    platform: 'win32',
    home: 'C:\\Users\\tester',
    env: { LOCALAPPDATA: 'C:\\Users\\tester\\AppData\\Local' },
  }), [path.join('C:\\Users\\tester\\AppData\\Local', 'Marina', 'bin')]);
  assert.equal(launcherFile({ platform: 'win32', dir: 'C:\\Marina' }), path.join('C:\\Marina', 'marina.cmd'));
  assert.equal(launcherFile({ platform: 'darwin', dir: '/Users/tester/.local/bin' }), path.join('/Users/tester/.local/bin', 'marina'));
});

test('test_m5_04_ac4_install_is_idempotent_and_status_tracks_staleness', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-cli-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const args = { platform: posix ? 'darwin' : 'win32', dir, exe: '/Applications/Marina.app/Contents/MacOS/Marina', script: '/Applications/Marina.app/Contents/Resources/bin/marina.js' };

  const missing = launcherStatus({ ...args, pathValue: '' });
  assert.equal(missing.installed, false);
  assert.equal(missing.onPath, false);

  const first = installLauncher(args);
  assert.equal(first.changed, true);
  assert.equal(fs.existsSync(first.file), true);
  if (posix) assert.equal(fs.statSync(first.file).mode & 0o777, 0o755);

  const status = launcherStatus({ ...args, pathValue: `${dir}${posix ? ':' : ';'}/usr/bin` });
  assert.deepEqual(
    { installed: status.installed, stale: status.stale, onPath: status.onPath },
    { installed: true, stale: false, onPath: true },
  );

  assert.equal(installLauncher(args).changed, false);
  const moved = launcherStatus({ ...args, exe: '/Applications/Moved/Marina', pathValue: '' });
  assert.equal(moved.stale, true);

  const withHome = { ...args, marinaHome: '/Users/tester/Library/Application Support/Marina' };
  installLauncher(withHome);
  assert.equal(launcherStatus({ ...withHome, pathValue: '' }).stale, false);
  assert.equal(launcherStatus({ ...withHome, marinaHome: '/tmp/other-home', pathValue: '' }).stale, true);

  const removed = removeLauncher(args);
  assert.equal(removed.removed, true);
  assert.equal(removeLauncher(args).removed, false);
  assert.equal(fs.existsSync(removed.file), false);
});

test('test_m5_05_ac5_generated_posix_launcher_passes_arguments', { skip: !posix }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-cli-run-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { file } = installLauncher({ platform: 'darwin', dir, exe: '/bin/echo', script: 'marina.js' });
  const result = spawnSync(file, ['--version', 'a b'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'marina.js --version a b');
});

test('test_m5_10_ac10_cli_path_follows_the_login_shell', async () => {
  assert.equal(
    mergePath(['/usr/bin:/Users/x/.local/bin', '/usr/bin:/bin'], { platform: 'darwin' }),
    '/usr/bin:/Users/x/.local/bin:/bin',
  );
  assert.equal(mergePath(['profile banner\n/usr/bin'], { platform: 'darwin' }), '/usr/bin');
  assert.equal(shellRcFile({ platform: 'darwin', shell: '/bin/zsh', home: '/Users/x' }), path.join('/Users/x', '.zshrc'));
  assert.equal(shellRcFile({ platform: 'linux', shell: '/bin/bash', home: '/home/x' }), path.join('/home/x', '.bashrc'));
  assert.equal(shellRcFile({ platform: 'darwin', shell: '/bin/bash', home: '/Users/x' }), path.join('/Users/x', '.bash_profile'));
  assert.equal(shellRcFile({ platform: 'win32', shell: 'C:\\Windows\\System32\\cmd.exe' }), null);
  assert.equal(
    pathCommand({ platform: 'darwin', shell: '/bin/zsh', dir: '/Users/x/.local/bin' }),
    'export PATH="/Users/x/.local/bin:$PATH"',
  );
  assert.equal(
    pathCommand({ platform: 'linux', shell: '/usr/bin/fish', dir: '/home/x/.local/bin' }),
    'set -gx PATH "/home/x/.local/bin" $PATH',
  );

  const merged = await loginShellPath({
    platform: 'darwin',
    shell: '/bin/zsh',
    current: '/usr/bin',
    run: async () => ({ stdout: '/Users/x/.local/bin:/usr/bin\n' }),
  });
  assert.equal(merged, '/Users/x/.local/bin:/usr/bin');
  const fallback = await loginShellPath({
    platform: 'darwin',
    shell: '/bin/zsh',
    current: '/usr/bin',
    run: async () => { throw new Error('shell failed'); },
  });
  assert.equal(fallback, '/usr/bin');
});

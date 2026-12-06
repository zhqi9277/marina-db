// Upgrade an npm-managed Marina installation in place.
import { spawn } from 'node:child_process';
import { PACKAGE, VERSION, checkNpmUpdate, installMethod } from './about.js';
import { jsonOut, out } from './ui/console.js';

const COMMAND = 'marina upgrade [--check] [--json]';

function runNpm(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('error', (error) => {
      reject(error.code === 'ENOENT' ? new Error('npm is required to upgrade Marina.') : error);
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm exited with code ${code}.`));
    });
  });
}

export function installArgs(pkg = PACKAGE) {
  return ['install', '--global', `${pkg}@latest`];
}

export async function runUpgrade(
  { check = false, json = false, help = false } = {},
  { checkUpdate = checkNpmUpdate, install = runNpm, method = installMethod() } = {},
) {
  if (help) return out(COMMAND);
  if (method === 'checkout') throw new Error('This Marina runs from a Git checkout — run marina update instead.');
  if (method === 'desktop') throw new Error('This marina command comes from Marina Desktop. Update the desktop app to update it.');
  if (method !== 'npm') throw new Error('This Marina installation is not managed by npm. Upgrade it through its original installation method.');

  const update = await checkUpdate();
  if (update.error) throw new Error(`Could not read the npm registry: ${update.error}`);

  if (check) {
    if (json) return jsonOut(update);
    if (update.updateAvailable) return out(`Marina ${VERSION} → ${update.latest} available. Run marina upgrade.`);
    return out(`Marina ${VERSION} is up to date (npm ${update.latest}).`);
  }

  if (!update.updateAvailable) return out(`Marina ${VERSION} is up to date (npm ${update.latest}).`);
  await install(installArgs());
  if (json) return jsonOut({ status: 'updated', from: VERSION, to: update.latest });
  out(`Marina upgraded to ${update.latest}. Open a new terminal to use it.`);
}

// One-time relocation of a runtime root that lived inside the app bundle.
// Entries are renamed when possible (same volume, atomic) and copied through a
// staging directory otherwise, so an interrupted copy never leaves a partial
// engines/ or data/ tree that looks initialized.
import fs from 'node:fs';
import path from 'node:path';

const ENTRIES = ['state.json', 'engines', 'data', 'etc', 'logs', 'run', 'cache', 'shims', 'tmp'];

function initialized(home) {
  if (fs.existsSync(path.join(home, 'state.json'))) return true;
  return ['engines', 'data'].some((dir) => {
    const target = path.join(home, dir);
    return fs.existsSync(target) && fs.readdirSync(target).length > 0;
  });
}

export function migrateHome(legacy, home) {
  const from = legacy ? path.resolve(legacy) : null;
  const to = path.resolve(home);
  if (!from) return { migrated: false, reason: 'no legacy home' };
  if (from === to) return { migrated: false, reason: 'same home' };
  if (!fs.existsSync(from)) return { migrated: false, reason: 'legacy home missing' };
  if (initialized(to)) return { migrated: false, reason: 'destination already initialized' };

  fs.mkdirSync(to, { recursive: true });
  const moved = [];
  const copied = [];
  const failed = [];
  const names = fs.existsSync(from) ? fs.readdirSync(from) : [];
  const ordered = [...ENTRIES.filter((name) => names.includes(name)), ...names.filter((name) => !ENTRIES.includes(name))];

  for (const name of ordered) {
    const source = path.join(from, name);
    const dest = path.join(to, name);
    if (fs.existsSync(dest)) continue;
    try {
      fs.renameSync(source, dest);
      moved.push(name);
      continue;
    } catch {
      // cross-device, or a file held open on Windows: copy without deleting the
      // original, so a failure here can never lose data
    }
    const stage = path.join(to, `.migrating-${name}`);
    try {
      fs.rmSync(stage, { recursive: true, force: true });
      fs.cpSync(source, stage, { recursive: true, errorOnExist: true, force: false });
      fs.renameSync(stage, dest);
      copied.push(name);
    } catch (error) {
      fs.rmSync(stage, { recursive: true, force: true });
      failed.push(`${name}: ${error.message}`);
    }
  }

  return { migrated: moved.length + copied.length > 0, moved, copied, failed, from, to };
}

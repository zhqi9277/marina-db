// Environment self-check, shared by `marina doctor` and the TUI doctor view.
// Local checks only.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirs, ensureDirs } from '../core/paths.js';
import { OS_LABEL, host } from '../core/platform.js';
import { engineList, activeCtx } from '../core/registry.js';
import { status, tcpProbe } from './lifecycle.js';
import { findBin } from '../install/archive.js';
import { depsOf, foreignDeps } from '../install/libcheck.js';
import { detectJava, javaHomeExists } from '../host/java.js';
import * as state from '../core/state.js';

export function repairHint(name, ok) {
  if (ok) return '';
  if (name === 'node') return 'install Node.js 18.17 or newer';
  if (name === 'tar') return 'install tar or add it to PATH';
  if (name === 'MARINA_HOME') return 'set MARINA_HOME to a writable directory';
  if (name === 'libs') return 'reinstall the listed engine or install the missing system library';
  if (name === 'ports') return 'run marina port <db> <free-port> for each listed engine';
  if (/^java \d+$/.test(name)) return 'install Java 21, or rerun marina install <engine> --java jre';
  return 'check the value and retry the command';
}

/**
 * @returns {Promise<Array<{name:string, value:string, ok:boolean, hint:string}>>}
 */
export async function runDoctor() {
  const checks = [];
  const add = (name, value, ok) => checks.push({ name, value, ok, hint: repairHint(name, ok) });

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  add('platform', `${OS_LABEL} ${process.arch}`, true);
  add('node', process.versions.node, nodeMajor >= 18);

  let tar = spawnSync('tar', ['--version'], { encoding: 'utf8' });
  if (!tar.error && tar.status !== 0) tar = spawnSync('tar', ['--help'], { encoding: 'utf8' });
  add('tar', (tar.stdout || tar.stderr || '').split('\n')[0] || 'missing', tar.status === 0);

  let writable = true;
  try {
    ensureDirs();
    fs.accessSync(dirs.root, fs.constants.W_OK);
  } catch {
    writable = false;
  }
  add('MARINA_HOME', dirs.root, writable);

  const libProblems = [];
  let inspected = 0;
  for (const engine of engineList) {
    if (!host.libInspector()) break;
    const ctx = activeCtx(engine);
    if (!ctx) continue;
    const bin = findBin(ctx.root, engine.serverBin || []);
    const deps = depsOf(bin);
    if (deps.skipped) {
      libProblems.push(`${engine.key}: could not inspect the server binary`);
      continue;
    }
    inspected++;
    for (const dep of deps.missing) libProblems.push(`${engine.key}: ${dep} (missing)`);
    for (const dep of foreignDeps(deps.deps.filter((d) => !deps.missing.includes(d)), ctx.root)) {
      libProblems.push(`${engine.key}: ${dep} (outside install)`);
    }
  }
  add('libs', host.libInspector()
    ? libProblems.length
      ? libProblems.join(', ')
      : inspected ? `all inspected engine libraries are self-contained (${inspected} checked)` : 'no installed engine binaries to inspect'
    : `skipped on ${OS_LABEL} (no library inspector)`, !host.libInspector() || libProblems.length === 0);

  const conflicts = [];
  for (const engine of engineList) {
    const ctx = activeCtx(engine);
    if (!ctx) continue;
    if (await tcpProbe(ctx.port)) {
      const st = await status(ctx);
      if (st.state === 'port-busy') conflicts.push(`${engine.key} port ${ctx.port}`);
    }
  }
  add('ports', conflicts.length ? conflicts.join(', ') : 'no foreign listeners', conflicts.length === 0);

  // engines that are not self-contained: an installed instance is unusable
  // without a matching JVM, and a missing one is what `install` will ask for
  for (const engine of engineList) {
    if (!engine.runtime) continue;
    const required = Number(engine.runtime.major);
    const saved = state.javaOf();
    const home = saved && saved.major === required && javaHomeExists(saved.home)
      ? saved.home
      : detectJava(required).match?.home || null;
    add(`java ${required}`, home || `not found — marina will offer a JRE/JDK when installing ${engine.key}`, Boolean(home));
  }

  return checks;
}

// Backup and restore through the dump tools shipped inside engine packages.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveRef } from '../core/registry.js';
import { clientEnv } from '../core/env.js';
import { dirs, mkdirp } from '../core/paths.js';
import { findBin } from '../install/archive.js';

const TOOLS = {
  mysql: { dump: ['mysqldump'], restore: ['mysql'] },
  mariadb: { dump: ['mariadb-dump', 'mysqldump'], restore: ['mariadb', 'mysql'] },
  postgres: { dump: ['pg_dump'], restore: ['psql'] },
  mongodb: { dump: ['mongodump'], restore: ['mongorestore'] },
};

function run(bin, args, { input, output } = {}) {
  return new Promise((resolve, reject) => {
    const stdin = input ? fs.openSync(input, 'r') : 'ignore';
    const stdout = output ? fs.openSync(output, 'w') : 'pipe';
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      if (typeof stdin === 'number') fs.closeSync(stdin);
      if (typeof stdout === 'number') fs.closeSync(stdout);
    };
    const child = spawn(bin, args, { stdio: [stdin, stdout, 'pipe'], env: clientEnv(), windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => { close(); reject(error); });
    child.on('close', (code) => { close(); resolve({ code, stderr }); });
  });
}

function commandFor(engine, ctx, file, mode) {
  const account = engine.account?.(ctx) || {};
  const tools = TOOLS[engine.key];
  if (!tools) throw new Error(`${engine.label} has no marina-managed backup or restore tool`);

  if (engine.key === 'mongodb') {
    const args = ['--host=127.0.0.1', `--port=${ctx.port}`, `--archive=${file}`];
    return { names: mode === 'backup' ? tools.dump : tools.restore, args };
  }

  const user = account.user || (engine.key === 'postgres' ? 'postgres' : 'root');

  if (engine.key === 'postgres') {
    const args = ['-h', '127.0.0.1', '-p', String(ctx.port), '-U', user, '-d', 'postgres'];
    return mode === 'backup'
      ? { names: tools.dump, args, output: file }
      : { names: tools.restore, args, input: file };
  }

  const args = ['-h', '127.0.0.1', '-P', String(ctx.port), '-u', user];
  if (account.password) args.push(`-p${account.password}`);
  return mode === 'backup'
    ? { names: tools.dump, args, output: file }
    : { names: tools.restore, args, input: file };
}

function defaultFile(engine, ctx) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const ext = engine.key === 'mongodb' ? 'archive' : 'sql';
  return path.join(dirs.root, 'backups', `${engine.key}-${ctx.major}-${stamp}.${ext}`);
}

async function execute(ref, file, mode) {
  const { engine, ctx } = resolveRef(ref);
  const target = file ? path.resolve(file) : defaultFile(engine, ctx);
  if (mode === 'backup') mkdirp(path.dirname(target));
  else if (!fs.existsSync(target)) throw new Error(`backup file not found: ${target}`);

  const plan = commandFor(engine, ctx, target, mode);
  const bin = findBin(ctx.root, plan.names);
  if (!bin) throw new Error(`${engine.label} ${ctx.version} has no ${plan.names.join(' or ')} tool`);
  const result = await run(bin, plan.args, { input: plan.input, output: plan.output });
  if (result.code !== 0) {
    throw new Error(`${path.basename(bin)} exited ${result.code}: ${result.stderr.trim()}`);
  }
  return { ref: `${engine.key}@${ctx.major}`, engine: engine.key, file: target, bytes: fs.statSync(target).size, tool: path.basename(bin) };
}

export function backup(ref, file) {
  return execute(ref, file, 'backup');
}

export function restore(ref, file) {
  return execute(ref, file, 'restore');
}

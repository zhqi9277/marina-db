// Resolve .marinarc services into running instances and apply their setup.
import fs from 'node:fs';
import path from 'node:path';
import { buildCtx, getEngine, resolveRef } from '../core/registry.js';
import { projectServices } from '../core/project.js';
import { changePort } from './settings.js';
import { findBin, spawnAsync } from '../install/archive.js';

export async function projectTargets(project) {
  const targets = [];
  for (const service of projectServices(project).filter((entry) => entry.start)) {
    const engine = getEngine(service.key);
    const ref = service.version ? `${service.key}@${service.version}` : service.key;
    const { ctx } = resolveRef(ref);
    let port = ctx.port;
    if (service.port !== null && service.port !== port) {
      const changed = await changePort(ctx, service.port);
      port = changed.port;
    }
    targets.push({
      ctx: buildCtx(engine, { major: ctx.major, version: ctx.version, port }),
      service,
      initFiles: service.init.map((file) => path.resolve(path.dirname(project.file), file)),
    });
  }
  return targets;
}

export async function runInitSql(target) {
  if (!target.initFiles.length) return [];
  const engine = target.ctx.engine;
  const bin = findBin(target.ctx.root, [engine.primaryClient]);
  if (!bin) throw new Error(`${engine.label} ${target.ctx.version} has no ${engine.primaryClient} client for init SQL`);

  const applied = [];
  for (const file of target.initFiles) {
    const sql = fs.readFileSync(file, 'utf8');
    const result = await spawnAsync(bin, engine.clientArgs(target.ctx), { input: sql });
    if (result.code !== 0) throw new Error(`${path.basename(file)} failed: ${result.stderr.trim()}`);
    applied.push({ file, bytes: Buffer.byteLength(sql) });
  }
  return applied;
}

// Java runtime resolution for engines that are not self-contained (Neo4j).
// An explicit choice wins; otherwise a recorded or detected Java is reused and
// only a truly missing runtime is downloaded.
import fs from 'node:fs';
import path from 'node:path';
import { dirs, mkdirp } from '../core/paths.js';
import { clientEnv } from '../core/env.js';
import { detectJava, javaHomeExists, probeJavaHome } from '../host/java.js';
import { downloadFile } from './download.js';
import { extractTar, discoverRoot } from './archive.js';
import { listVersions } from './versions.js';
import { resolveTemurin } from './adoptium.js';
import * as state from '../core/state.js';
import { info } from '../ui/console.js';

const MARKER = '.marina-runtime.json';
const KINDS = { jre: 'JRE', jdk: 'JDK' };

function javaError(code, message, extra = {}) {
  return Object.assign(new Error(message), { code }, extra);
}

/** The Java a catalog target needs: `target.java` in the manifest wins. */
export function requiredJava(engine, target = {}) {
  if (!engine.runtime) return null;
  return { kind: engine.runtime.kind, major: String(target.java || engine.runtime.major) };
}

/** A runtime marina downloaded earlier, or null. */
export function installedRuntime(kind, major) {
  const base = path.join(dirs.runtimes, kind, major);
  let versions = [];
  try {
    versions = fs.readdirSync(base);
  } catch {
    return null;
  }
  for (const version of versions) {
    const home = path.join(base, version);
    if (fs.existsSync(path.join(home, MARKER)) && javaHomeExists(home)) return { home, major: Number(major), kind };
  }
  return null;
}

/** Environment for `neo4j`/`neo4j-admin`: the chosen JVM first on PATH. */
export function javaEnv(ctx) {
  if (!ctx.javaHome) throw javaError('JAVA_MISSING', `${ctx.engine.label} needs a Java runtime — reinstall with --java`);
  const base = clientEnv();
  return {
    ...base,
    JAVA_HOME: ctx.javaHome,
    PATH: `${path.join(ctx.javaHome, 'bin')}${path.delimiter}${base.PATH || ''}`,
  };
}

function remember(hit, chosen) {
  state.setJava({ major: hit.major, kind: chosen, home: hit.home });
  return hit;
}

async function runtimeEntry(kind, major) {
  let published = null;
  try {
    const { versions } = await listVersions(kind);
    published = versions.find((row) => row.major === major) || null;
  } catch {
    // the JVM does not depend on marina's catalog: an unreachable manifest must
    // not block an install that can still fetch Temurin directly
    published = null;
  }
  if (published) return published;
  // The catalog may not carry this runtime yet. Temurin is the source marina
  // publishes from, so resolve it live and keep verifying the checksum.
  try {
    const upstream = await resolveTemurin(kind, major);
    info(`${KINDS[kind] || kind} ${major} is not in the catalog — using eclipse temurin ${upstream.version}`);
    return { ...upstream, major: String(major), urls: [upstream.url] };
  } catch (error) {
    throw javaError('JAVA_UNAVAILABLE',
      `${error.message}\n  hint: install Java ${major} yourself and pass --java=/path/to/java-home`);
  }
}

async function downloadRuntime({ kind, major }, { onProgress, signal } = {}) {
  const reuse = installedRuntime(kind, major);
  if (reuse) return reuse;

  const hit = await runtimeEntry(kind, major);

  const name = path.basename(new URL(hit.urls[0]).pathname);
  const tarball = path.join(dirs.cache, kind, hit.version, name);
  await downloadFile(hit.urls[0], tarball, {
    sha256: hit.sha256,
    size: hit.size,
    label: `${kind}-${hit.version}`,
    onProgress,
    signal,
  });

  const dest = path.join(dirs.runtimes, kind, major, hit.version);
  const stage = `${dest}.stage`;
  fs.rmSync(stage, { recursive: true, force: true });
  try {
    await extractTar(tarball, stage);
    const root = discoverRoot(stage, ['bin/java']);
    if (!root) throw new Error(`${KINDS[kind] || kind} ${hit.version} payload has no bin/java`);
    mkdirp(path.dirname(dest));
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(root, dest);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(dest, MARKER), JSON.stringify({ kind, version: hit.version, sha256: hit.sha256 }));
  return { home: dest, major: Number(major), kind };
}

/**
 * Decide which Java home this instance runs on.
 *
 * `java` comes from `--java`: `'jre'`, `'jdk'` or `{ path }`. Without it a
 * recorded runtime or a detected JVM of the required major is reused, and a
 * missing runtime is an error — a dialog decides that, not a silent 200 MB
 * download.
 */
export async function resolveJava(engine, target, { java = null } = {}, { onProgress, signal } = {}) {
  const spec = requiredJava(engine, target);
  if (!spec) return null;
  const required = Number(spec.major);

  if (java === 'jre' || java === 'jdk') {
    return remember(await downloadRuntime(spec, { onProgress, signal }), java);
  }

  if (java && typeof java === 'object' && java.path) {
    const hit = probeJavaHome(String(java.path));
    if (!hit) throw javaError('JAVA_INVALID', `${java.path} is not a usable Java home\n  hint: pass the directory that contains bin/java`);
    if (hit.major !== required) {
      throw javaError('JAVA_VERSION', `${java.path} is Java ${hit.major}, ${engine.label} needs Java ${required}`);
    }
    return remember({ ...hit, kind: 'host' }, 'host');
  }

  const saved = state.javaOf();
  if (saved && Number(saved.major) === required && javaHomeExists(saved.home)) {
    return { home: saved.home, major: required, kind: saved.kind };
  }

  const detected = detectJava(required);
  if (detected.match) return remember({ ...detected.match, kind: 'host' }, 'host');

  const found = detected.found.map((row) => row.major).join(', ');
  if (found) {
    throw javaError('JAVA_VERSION',
      `${engine.label} needs Java ${required}, this machine has Java ${found}\n  hint: marina install ${engine.key} --java=jre   (downloads ${KINDS[spec.kind]} ${required})`);
  }
  throw javaError('JAVA_MISSING',
    `${engine.label} needs Java ${required} and none was found\n  hint: marina install ${engine.key} --java=jre   (downloads ${KINDS[spec.kind]} ${required})\n        marina install ${engine.key} --java=/path/to/java-home`,
    { required });
}

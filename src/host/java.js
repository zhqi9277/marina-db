// JVM discovery. Engines that ship a Java server (Neo4j) need a runtime that
// marina does not package, so the install path asks this module first.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { IS_MAC, IS_WIN } from '../core/platform.js';

/** `openjdk version "21.0.5"` -> 21, `java version "1.8.0_401"` -> 8 */
export function javaMajorOf(text) {
  const match = /version\s+"(\d+)(?:\.(\d+))?/.exec(String(text || ''));
  if (!match) return null;
  return match[1] === '1' ? Number(match[2]) : Number(match[1]);
}

export function javaBinOf(home) {
  return path.join(home, 'bin', IS_WIN ? 'java.exe' : 'java');
}

export function javaHomeExists(home) {
  return Boolean(home) && fs.existsSync(javaBinOf(home));
}

/** `{ home, major }` when the executable answers, else null. */
export function probeJavaHome(home) {
  if (!javaHomeExists(home)) return null;
  // macOS ships /usr/bin/java as a stub that exists without any JDK: only the
  // exit code and the banner tell a real runtime from that stub.
  const res = spawnSync(javaBinOf(home), ['-version'], { encoding: 'utf8', timeout: 10000, windowsHide: true });
  if (res.error || res.status !== 0) return null;
  const major = javaMajorOf(`${res.stderr || ''}${res.stdout || ''}`);
  return major ? { home, major } : null;
}

function readdir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name));
  } catch {
    return [];
  }
}

/** Candidate homes, cheapest and most explicit first. */
function candidateHomes() {
  const homes = [];
  if (process.env.MARINA_JAVA) homes.push(process.env.MARINA_JAVA);
  if (process.env.JAVA_HOME) homes.push(process.env.JAVA_HOME);
  for (const entry of String(process.env.PATH || '').split(path.delimiter)) {
    if (entry) homes.push(path.dirname(entry));
  }
  if (IS_MAC) {
    const javaHome = spawnSync('/usr/libexec/java_home', ['-V'], { encoding: 'utf8', timeout: 10000 });
    if (javaHome.status === 0) {
      for (const line of `${javaHome.stdout || ''}${javaHome.stderr || ''}`.split('\n')) {
        const match = /^\s+\S+\s+(\S+)\s*$/.exec(line);
        if (match) homes.push(match[1]);
      }
    }
    for (const base of [
      path.join(os.homedir(), 'Library', 'Java', 'JavaVirtualMachines'),
      '/Library/Java/JavaVirtualMachines',
    ]) {
      homes.push(...readdir(base).map((bundle) => path.join(bundle, 'Contents', 'Home')));
    }
  } else if (IS_WIN) {
    for (const base of [
      path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Java'),
      path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Eclipse Adoptium'),
      path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Amazon Corretto'),
      path.join(process.env['LOCALAPPDATA'] || '', 'Programs', 'Eclipse Adoptium'),
    ]) {
      homes.push(...readdir(base));
    }
  } else {
    for (const base of ['/usr/lib/jvm', '/usr/java', '/opt/java']) {
      homes.push(...readdir(base));
    }
  }
  return homes;
}

/**
 * Every Java runtime this machine can offer.
 * A runtime whose major differs from `required` stays in `found`: the callers
 * must tell "not installed" apart from "installed, wrong version".
 */
export function detectJava(required) {
  const seen = new Set();
  const found = [];
  for (const home of candidateHomes()) {
    // macOS keeps a launcher stub in /usr/bin that answers only while some JDK
    // is installed; /usr is not a Java home and must never be recorded as one.
    if (IS_MAC && home === '/usr') continue;
    const bin = javaBinOf(home);
    if (seen.has(bin)) continue;
    seen.add(bin);
    const hit = probeJavaHome(home);
    if (hit) found.push(hit);
  }
  return {
    required: Number(required),
    found,
    match: found.find((row) => row.major === Number(required)) || null,
  };
}

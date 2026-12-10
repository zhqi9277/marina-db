// Prints the catalog entries for the JVM that engines like Neo4j need.
//
// The runtimes are not built or re-hosted by marina: the entries point at the
// upstream Eclipse Temurin archives, so only the checksum has to be trusted.
// Merge the output into manifest.json on the engine-catalog branch.
//
//   node scripts/runtime-manifest.mjs [feature=21]
import { resolveTemurin } from '../src/install/adoptium.js';

const FEATURE = process.argv[2] || '21';
const TARGETS = [
  { os: 'darwin', arch: 'x64' },
  { os: 'darwin', arch: 'arm64' },
  { os: 'linux', arch: 'x64' },
  { os: 'linux', arch: 'arm64' },
  { os: 'win32', arch: 'x64' },
];
const KINDS = ['jre', 'jdk'];

const artifacts = [];
for (const kind of KINDS) {
  for (const target of TARGETS) {
    const resolved = await resolveTemurin(kind, FEATURE, { platform: target.os, arch: target.arch });
    artifacts.push({ name: kind, os: target.os, arch: target.arch, ...resolved });
  }
}
process.stdout.write(JSON.stringify({ schema: 1, artifacts }, null, 2) + '\n');

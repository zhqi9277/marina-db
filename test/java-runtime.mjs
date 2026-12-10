// Java resolution for engines that ship no interpreter (Neo4j): banner parsing,
// host detection, reuse of a recorded runtime and actionable failures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';

const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-java-'));
process.env.MARINA_HOME = HOME;
delete process.env.MARINA_JAVA;
delete process.env.JAVA_HOME;

const { javaMajorOf, detectJava, probeJavaHome } = await import('../src/host/java.js');
const { requiredJava, resolveJava, installedRuntime } = await import('../src/install/java.js');
const state = await import('../src/core/state.js');

after(() => fs.rmSync(HOME, { recursive: true, force: true }));

const posixOnly = process.platform === 'win32' ? 'POSIX fake java executable' : false;
// A runtime home is recognised by the launcher its platform uses.
const JAVA_EXE = process.platform === 'win32' ? 'java.exe' : 'java';

/** A directory that answers `bin/java -version` with `banner`. */
function fakeHome(name, banner) {
  const home = path.join(HOME, 'fake', name);
  fs.mkdirSync(path.join(home, 'bin'), { recursive: true });
  const file = path.join(home, 'bin', 'java');
  fs.writeFileSync(file, `#!/bin/sh\necho '${banner}' >&2\n`);
  fs.chmodSync(file, 0o755);
  return home;
}

const java21 = fakeHome('jdk-21', 'openjdk version "21.0.5" 2024-10-15');
const java17 = fakeHome('jdk-17', 'openjdk version "17.0.12" 2024-07-16');

const neo4j = { key: 'neo4j', label: 'Neo4j', runtime: { kind: 'jre', major: '21' } };

test('test_fr_java_01_ac1_version_banner_parses_modern_and_legacy_scheme', () => {
  assert.equal(javaMajorOf('openjdk version "21.0.5" 2024-10-15'), 21);
  assert.equal(javaMajorOf('java version "1.8.0_401"'), 8);
  assert.equal(javaMajorOf('openjdk version "17.0.12" 2024-07-16'), 17);
  assert.equal(javaMajorOf('no version here'), null);
});

test('test_fr_java_02_ac2_manifest_java_hint_overrides_the_engine_default', () => {
  assert.deepEqual(requiredJava(neo4j, { java: '17' }), { kind: 'jre', major: '17' });
  assert.deepEqual(requiredJava(neo4j, {}), { kind: 'jre', major: '21' });
  assert.equal(requiredJava({ key: 'redis' }, {}), null);
});

test('test_fr_java_03_ac3_detection_matches_the_required_major_only', { skip: posixOnly }, () => {
  process.env.MARINA_JAVA = java21;
  const hit = detectJava(21);
  assert.equal(hit.match?.home, java21);

  process.env.MARINA_JAVA = java17;
  const other = detectJava(99);
  assert.equal(other.match, null);
  assert.ok(other.found.some((row) => row.home === java17 && row.major === 17));
  delete process.env.MARINA_JAVA;
});

test('test_fr_java_08_ac8_a_broken_java_stub_is_not_a_runtime', { skip: posixOnly }, () => {
  const stub = path.join(HOME, 'fake', 'stub');
  fs.mkdirSync(path.join(stub, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(stub, 'bin', 'java'), '#!/bin/sh\nexit 1\n');
  fs.chmodSync(path.join(stub, 'bin', 'java'), 0o755);
  assert.equal(probeJavaHome(stub), null);
});

test('test_fr_java_04_ac4_recorded_runtime_is_reused_without_asking', { skip: posixOnly }, async () => {
  state.setJava({ major: 21, kind: 'host', home: java21 });
  const java = await resolveJava(neo4j, {}, {});
  assert.equal(java.home, java21);
  assert.equal(java.major, 21);
});

test('test_fr_java_05_ac5_explicit_home_with_the_wrong_major_is_rejected', { skip: posixOnly }, async () => {
  await assert.rejects(
    () => resolveJava({ ...neo4j, runtime: { kind: 'jre', major: '17' } }, {}, { java: { path: java21 } }),
    (error) => error.code === 'JAVA_VERSION' && /Java 21, Neo4j needs Java 17/.test(error.message),
  );
});

test('test_fr_java_06_ac6_no_matching_runtime_fails_with_a_java_hint', { skip: posixOnly }, async () => {
  state.setJava(null);
  await assert.rejects(
    () => resolveJava(neo4j, { java: '99' }, {}),
    (error) => ['JAVA_MISSING', 'JAVA_VERSION'].includes(error.code) && /--java=jre/.test(error.message),
  );
});

test('test_fr_java_07_ac7_downloaded_runtime_is_found_on_disk', () => {
  const home = path.join(HOME, 'runtimes', 'jre', '21', '21.0.5');
  fs.mkdirSync(path.join(home, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(home, 'bin', JAVA_EXE), '');
  fs.writeFileSync(path.join(home, '.marina-runtime.json'), '{"kind":"jre"}');
  assert.equal(installedRuntime('jre', '21')?.home, home);
  assert.equal(installedRuntime('jdk', '21'), null);
});

test('test_fr_java_10_ac10_temurin_targets_and_release_versions_are_normalized', async () => {
  const { adoptiumTarget, releaseVersion } = await import('../src/install/adoptium.js');

  const targets = [
    ['darwin', 'arm64', { os: 'mac', arch: 'aarch64' }],
    ['darwin', 'x64', { os: 'mac', arch: 'x64' }],
    ['win32', 'x64', { os: 'windows', arch: 'x64' }],
    ['linux', 'arm64', { os: 'linux', arch: 'aarch64' }],
  ];
  for (const [platform, arch, expected] of targets) {
    assert.deepEqual(adoptiumTarget(platform, arch), expected);
  }
  assert.throws(() => adoptiumTarget('openharmony', 'arm64'), /no eclipse temurin build/);

  const versions = [['jdk-21.0.13.1+2', '21.0.13'], ['jdk-17.0.12+7', '17.0.12']];
  for (const [name, expected] of versions) assert.equal(releaseVersion(name), expected);
});

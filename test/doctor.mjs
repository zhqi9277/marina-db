// Local self-check contract (no network).
import assert from 'node:assert/strict';
import test from 'node:test';
import { runDoctor, repairHint } from '../src/runtime/doctor.js';

test('doctor returns named checks with boolean verdicts', async () => {
  const checks = await runDoctor();
  assert.ok(Array.isArray(checks));
  assert.ok(checks.length >= 6);

  const names = checks.map((c) => c.name);
  for (const required of ['platform', 'node', 'tar', 'MARINA_HOME', 'libs', 'ports']) {
    assert.ok(names.includes(required), `missing check: ${required}`);
  }
  for (const c of checks) {
    assert.equal(typeof c.name, 'string');
    assert.equal(typeof c.value, 'string');
    assert.equal(typeof c.ok, 'boolean');
  }
});

test('test_doctor_02_ac1_checks_carry_actionable_hints', async () => {
  const checks = await runDoctor();
  for (const check of checks) {
    assert.equal(typeof check.hint, 'string');
    if (!check.ok) assert.ok(check.hint.length > 0, `${check.name} needs a repair hint`);
  }
});

test('test_doctor_03_ac2_repair_hints_cover_common_failures', () => {
  assert.equal(repairHint('ports', true), '');
  assert.equal(repairHint('node', false), 'install Node.js 18.17 or newer');
  assert.equal(repairHint('tar', false), 'install tar or add it to PATH');
  assert.equal(repairHint('MARINA_HOME', false), 'set MARINA_HOME to a writable directory');
  assert.equal(repairHint('libs', false), 'reinstall the listed engine or install the missing system library');
  assert.equal(repairHint('ports', false), 'run marina port <db> <free-port> for each listed engine');
  assert.equal(repairHint('java 21', false), 'install Java 21, or rerun marina install <engine> --java jre');
});

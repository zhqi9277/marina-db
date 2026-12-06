// OS hook rendering (no launchctl/systemctl, no filesystem writes).
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderUnit, CLI, NODE, configureAutostart, systemdEscape } from '../src/runtime/autostart.js';

test('launchd unit runs marina start --autostart', () => {
  const xml = renderUnit(['mysql:8.4'], { manager: 'launchd', dir: '/tmp', file: '/tmp/x.plist' });
  assert.match(xml, /com\.marina\.autostart/);
  assert.ok(xml.includes(CLI));
  assert.ok(xml.includes(NODE));
  assert.match(xml, /<string>--autostart<\/string>/);
  assert.match(xml, /<key>RunAtLoad<\/key><true\/>/);
});

test('systemd unit runs marina start --autostart', () => {
  const unit = renderUnit(['redis:7'], { manager: 'systemd', dir: '/tmp', file: '/tmp/x.service' });
  assert.match(unit, /ExecStart=.*start --autostart/);
  assert.match(unit, /WantedBy=default\.target/);
});

test('test_m0_03_ac3_autostart_command_configurable', () => {
  const target = { manager: 'systemd', dir: '/tmp', file: '/tmp/x.service' };
  try {
    configureAutostart({ node: '/opt/marina/Marina', cli: '--cli' });
    const unit = renderUnit(['redis:7'], target);
    assert.match(unit, /ExecStart="\/opt\/marina\/Marina" "--cli"/);
    const override = renderUnit(['redis:7'], target, { node: '/custom/node', cli: '/custom/cli.js' });
    assert.match(override, /ExecStart="\/custom\/node" "\/custom\/cli.js"/);
  } finally {
    configureAutostart({ node: NODE, cli: CLI });
  }
  assert.ok(renderUnit(['redis:7'], target).includes(systemdEscape(NODE)));
});

test('unknown manager is rejected', () => {
  assert.throws(() => renderUnit([], { manager: 'unknown' }), /autostart is not available on this host/);
});

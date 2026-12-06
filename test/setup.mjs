// Data directory window: handlers, validation and the quit path.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { askDataHome } = await import('../desktop/main/setup.js');

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-setup-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function fakeElectron({ picked = null } = {}) {
  const handlers = new Map();
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.destroyed = false;
      this.events = new Map();
    }

    once(name, callback) {
      const all = this.events.get(name) || [];
      all.push(callback);
      this.events.set(name, all);
      return this;
    }

    on(name, callback) {
      return this.once(name, callback);
    }

    emit(name) {
      for (const callback of this.events.get(name) || []) callback();
    }

    show() {}

    focus() {}

    isDestroyed() {
      return this.destroyed;
    }

    close() {
      this.destroyed = true;
      this.emit('closed');
    }

    loadFile() {
      return Promise.resolve();
    }
  }
  const ipcMain = {
    handle(channel, callback) {
      handlers.set(channel, callback);
    },
    removeHandler(channel) {
      handlers.delete(channel);
    },
  };
  const dialog = {
    showOpenDialog: async () => (picked ? { canceled: false, filePaths: [picked] } : { canceled: true, filePaths: [] }),
  };
  const app = { getLocale: () => 'zh-CN', isPackaged: true };
  return { electron: { app, BrowserWindow, dialog, ipcMain }, handlers };
}

test('test_desktop_datadir_02_setup_confirm_creates_the_full_path', async (t) => {
  const base = temp(t);
  const home = path.join(base, 'Marina');
  const { electron, handlers } = fakeElectron();

  const choice = askDataHome({ electron, defaultHome: path.join(base, 'default', 'Marina') });
  const state = handlers.get('marina:setup-state')();
  assert.equal(state.mode, 'first');
  assert.equal(state.zh, true);

  const result = handlers.get('marina:setup-confirm')({}, home);
  assert.deepEqual(result, { ok: true, path: home });
  assert.equal(await choice, home);
  assert.equal(fs.existsSync(home), true);
  assert.equal(handlers.has('marina:setup-confirm'), false);
});

test('test_desktop_datadir_03_setup_check_rejects_and_browse_adds_the_marina_folder', async (t) => {
  const base = temp(t);
  const { electron, handlers } = fakeElectron({ picked: base });

  const choice = askDataHome({ electron, defaultHome: path.join(base, 'Marina') });
  assert.equal(handlers.get('marina:setup-check')({}, 'relative/dir').reason, 'relative');
  assert.equal(await handlers.get('marina:setup-browse')({}, ''), path.join(base, 'Marina'));

  handlers.get('marina:setup-quit')();
  assert.equal(await choice, null);
});

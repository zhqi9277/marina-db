// M3 shell: window, tray, single-instance lock, renderer boundary and in-app links.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { contentSecurityPolicy, contentSecurityPolicyHeader } = await import('../desktop/main/csp.js');
const desktopVersion = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')).version;
const { launcherDirs } = await import('../desktop/core/cli.js');
const {
  createShell,
  externalTarget,
  externalWindowOptions,
  isAppUrl,
  resolveUiEntry,
  trayMenu,
  windowOptions,
} = await import('../desktop/main/shell.js');

function emitter() {
  const handlers = new Map();
  return {
    on(name, callback) {
      const all = handlers.get(name) || [];
      all.push(callback);
      handlers.set(name, all);
      return this;
    },
    emit(name, ...args) {
      for (const callback of handlers.get(name) || []) callback(...args);
    },
  };
}

function makeElectron() {
  const app = emitter();
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-downloads-'));
  Object.assign(app, {
    quitCount: 0,
    requestSingleInstanceLock: () => true,
    quit() { this.quitCount += 1; },
    whenReady: async () => {},
    getName: () => 'Marina',
    getVersion: () => desktopVersion,
    isPackaged: false,
    getPath: (name) => (name === 'downloads' ? downloads : path.join(downloads, name)),
  });

  const windows = [];
  const handlers = new Map();
  const appHandlers = new Map();
  const opened = [];
  let headerHandler = null;
  let windowHandler = null;

  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.events = emitter();
      this.webContents = emitter();
      this.shows = 0;
      this.focuses = 0;
      this.hidden = false;
      this.closed = false;
      this.destroyed = false;
      this.loadedFile = null;
      this.loadedUrl = null;
      Object.assign(this.webContents, {
        getURL: () => this.loadedUrl,
        setWindowOpenHandler(handler) { this.openHandler = handler; },
        goBack: () => { this.wentBack = true; },
        goForward: () => { this.wentForward = true; },
        executeJavaScript: async () => 'object',
      });
      windows.push(this);
    }

    on(name, callback) { this.events.on(name, callback); }
    once(name, callback) { this.events.on(name, callback); }
    isDestroyed() { return this.closed || this.destroyed; }
    isMinimized() { return false; }
    isMaximized() { return Boolean(this.maximized); }
    restore() { this.restored = true; }
    minimize() { this.minimized = true; }
    maximize() { this.maximized = true; }
    unmaximize() { this.maximized = false; }
    show() { this.shows += 1; }
    focus() { this.focuses += 1; }
    hide() { this.hidden = true; }
    async loadFile(file) { this.loadedFile = file; }
    async loadURL(url) { this.loadedUrl = url; }
    reload() { this.reloaded = true; }
    close() { this.closed = true; this.events.emit('closed'); }
    destroy() { this.destroyed = true; this.events.emit('closed'); }
  }

  class Tray {
    constructor(image) {
      this.image = image;
      this.events = emitter();
      this.destroyed = false;
    }

    setToolTip(value) { this.tooltip = value; }
    setContextMenu(menu) { this.menu = menu; }
    on(name, callback) { this.events.on(name, callback); }
    destroy() { this.destroyed = true; }
  }

  const backend = {
    invoked: [],
    disposed: false,
    invoke: async (name, payload) => { this.invoked.push({ name, payload }); return {}; },
    on: () => () => {},
    dispose() { this.disposed = true; },
  };

  const electron = {
    app,
    BrowserWindow,
    ipcMain: {
      handle(name, handler) { handlers.set(name, handler); },
      on(name, handler) {
        if (name === 'marina:window') windowHandler = handler;
        else appHandlers.set(name, handler);
      },
    },
    Menu: { buildFromTemplate: (template) => template },
    shell: { openPath: async (target) => { opened.push(target); return ''; } },
    dialog: {
      showOpenDialog: async () => ({ canceled: false, filePaths: ['/tmp/mysql-8.4.11.tar.gz'] }),
    },
    nativeImage: {
      createEmpty: () => ({}),
      createFromPath: () => ({ resize: () => ({ source: 'logo' }) }),
    },
    session: {
      defaultSession: {
        webRequest: {
          onHeadersReceived(handler) { headerHandler = handler; },
        },
      },
    },
    Tray,
  };

  return {
    app, backend, electron, windows, downloads, opened,
    handlers: () => handlers,
    appHandler: (name) => appHandlers.get(name),
    headerHandler: () => headerHandler,
    windowHandler: () => windowHandler,
  };
}

async function boot(env, overrides = {}) {
  return createShell({
    electron: env.electron,
    backend: env.backend,
    uiFile: '/tmp/marina-ui/index.html',
    preload: '/tmp/marina-preload/index.mjs',
    icon: '/tmp/marina-assets/logo.png',
    cliPath: async () => process.env.PATH || '',
    ...overrides,
  });
}

test('test_m3_01_ac1_window_uses_context_isolated_preload_and_packaged_ui', async () => {
  const options = windowOptions({ preload: '/preload/index.mjs', icon: '/logo.png', dev: false });
  assert.equal(options.show, false);
  assert.equal(options.webPreferences.preload, '/preload/index.mjs');
  assert.equal(options.webPreferences.contextIsolation, true);
  assert.equal(options.webPreferences.nodeIntegration, false);
  assert.equal(options.webPreferences.sandbox, false);
  assert.equal(options.webPreferences.webSecurity, true);
  assert.equal(options.webPreferences.allowRunningInsecureContent, false);
  assert.equal(options.webPreferences.devTools, false);
  assert.equal(windowOptions({ preload: '/preload/index.mjs', dev: true }).webPreferences.devTools, true);

  const mac = windowOptions({ preload: '/preload/index.mjs', platform: 'darwin' });
  assert.equal(mac.titleBarStyle, 'hidden');
  assert.deepEqual(mac.trafficLightPosition, { x: 18, y: 14 });
  assert.equal(mac.frame, undefined);
  const win = windowOptions({ preload: '/preload/index.mjs', platform: 'win32' });
  assert.equal(win.frame, false);
  assert.equal(win.titleBarStyle, undefined);

  const env = makeElectron();
  await boot(env);
  const main = env.windows[0];
  env.windowHandler()({}, 'minimize');
  assert.equal(main.minimized, true);
  env.windowHandler()({}, 'maximize');
  assert.equal(main.maximized, true);
  env.windowHandler()({}, 'maximize');
  assert.equal(main.maximized, false);
  env.windowHandler()({}, 'close');
  assert.equal(main.closed, true);
  env.app.emit('before-quit');

  const resourcesPath = path.join(path.sep, 'resources');
  const packaged = path.join(resourcesPath, 'ui', 'index.html');
  const mainDir = path.join(path.sep, 'repo', 'desktop', 'main');
  assert.equal(
    resolveUiEntry({
      resourcesPath,
      mainDir,
      exists: (file) => file === packaged,
    }),
    packaged,
  );
  assert.equal(
    resolveUiEntry({
      resourcesPath,
      mainDir,
      exists: () => false,
    }),
    path.resolve(mainDir, '..', 'ui', 'dist', 'index.html'),
  );
});

test('test_m3_02_ac2_single_instance_reuses_the_existing_window', async () => {
  const env = makeElectron();
  const shell = await boot(env);

  assert.equal(shell.started, true);
  assert.equal(env.windows.length, 1);
  assert.equal(env.windows[0].loadedFile, '/tmp/marina-ui/index.html');
  assert.ok(env.windows[0].shows >= 1);

  env.app.emit('second-instance');

  assert.equal(env.windows.length, 1);
  assert.ok(env.windows[0].focuses >= 2);

  env.app.emit('before-quit');
  assert.equal(env.backend.disposed, true);

  const second = makeElectron();
  second.app.requestSingleInstanceLock = () => false;
  const rejected = await boot(second);
  assert.equal(rejected.started, false);
  assert.equal(second.app.quitCount, 1);
  assert.equal(second.windows.length, 0);
});

test('test_m3_03_ac3_tray_offers_show_and_quit', () => {
  const actions = [];
  const menu = trayMenu({
    show: () => actions.push('show'),
    quit: () => actions.push('quit'),
  });

  assert.deepEqual(menu.map((item) => item.label ?? item.type), ['显示 Marina', 'separator', '退出 Marina']);
  menu[0].click();
  menu[2].click();
  assert.deepEqual(actions, ['show', 'quit']);
});

test('test_m3_04_ac4_csp_and_navigation_keep_content_local', async () => {
  const production = contentSecurityPolicy();
  assert.match(production, /default-src 'self'/);
  assert.match(production, /object-src 'none'/);
  assert.match(production, /base-uri 'none'/);
  assert.doesNotMatch(production, /unsafe-eval/);
  assert.doesNotMatch(production, /127\.0\.0\.1/);
  // meta CSP cannot enforce frame-ancestors and Chromium logs an error for it
  assert.doesNotMatch(production, /frame-ancestors/);
  assert.match(contentSecurityPolicyHeader(), /frame-ancestors 'none'/);

  const development = contentSecurityPolicy({ dev: true });
  assert.match(development, /unsafe-eval/);
  assert.match(development, /ws:\/\/127\.0\.0\.1:\*/);

  assert.equal(isAppUrl('file:///tmp/marina-ui/index.html#/detail', 'file:///tmp/marina-ui/index.html'), true);
  assert.equal(isAppUrl('http://127.0.0.1:5173/logs', 'http://127.0.0.1:5173/'), true);
  assert.equal(isAppUrl('https://example.com', 'file:///tmp/marina-ui/index.html'), false);

  const env = makeElectron();
  await boot(env, { devUrl: 'http://127.0.0.1:5173/' });
  let result;
  env.headerHandler()({ url: 'http://127.0.0.1:5173/', responseHeaders: {} }, (next) => { result = next; });
  assert.match(result.responseHeaders['Content-Security-Policy'][0], /ws:\/\/127\.0\.0\.1:\*/);
  env.headerHandler()({ url: 'https://example.com/', responseHeaders: {} }, (next) => { result = next; });
  assert.equal(result.responseHeaders['Content-Security-Policy'], undefined);
});

test('test_m3_05_ac5_external_links_open_in_an_electron_window', async () => {
  const options = externalWindowOptions();
  assert.equal(options.webPreferences.preload, undefined);
  assert.equal(options.webPreferences.contextIsolation, true);
  assert.equal(options.webPreferences.nodeIntegration, false);
  assert.equal(options.webPreferences.sandbox, false);
  assert.equal(options.webPreferences.webSecurity, true);

  const env = makeElectron();
  const shell = await boot(env);
  const contents = env.windows[0].webContents;
  let prevented = false;
  contents.emit(
    'will-navigate',
    { preventDefault() { prevented = true; } },
    'https://example.com/docs',
  );

  assert.equal(prevented, true);
  assert.equal(shell.getExternalWindows().length, 1);
  assert.equal(shell.getExternalWindows()[0].loadedUrl, 'https://example.com/docs');

  assert.deepEqual(contents.openHandler({ url: 'https://example.org/help' }), { action: 'deny' });
  assert.equal(shell.getExternalWindows().length, 2);
  assert.equal(shell.getExternalWindows()[1].loadedUrl, 'https://example.org/help');

  assert.equal(externalTarget('javascript:alert(1)'), null);
  assert.equal(externalTarget('mailto:hello@example.com'), null);
});

test('test_m4_02_ac2_app_info_reports_desktop_version_and_changelog', async () => {
  const env = makeElectron();
  const shell = await boot(env);
  const info = await env.handlers().get('marina:app-info')();
  assert.equal(info.name, 'Marina');
  assert.equal(info.version, desktopVersion);
  assert.equal(info.packaged, false);
  assert.equal(info.platform, process.platform);
  assert.equal(info.releasePage, 'https://github.com/zhqi9277/marina-db/releases');
  assert.equal(path.basename(info.downloadDir), 'Marina');
  assert.ok(info.changelog.length > 0);
  assert.equal(info.changelog[0].version, desktopVersion, 'desktop changelog must lead with the app version');

  const before = shell.getExternalWindows().length;
  env.appHandler('marina:app-open')({}, 'https://github.com/zhqi9277/marina-db/releases/tag/desktop-v0.1.2');
  assert.equal(shell.getExternalWindows().length, before + 1);
  env.appHandler('marina:app-open')({}, 'https://example.com/evil');
  env.appHandler('marina:app-open')({}, 'javascript:alert(1)');
  assert.equal(shell.getExternalWindows().length, before + 1);

  const dir = path.join(env.downloads, 'Marina');
  fs.mkdirSync(dir, { recursive: true });
  const installer = path.join(dir, 'Marina-0.1.2-mac-arm64.dmg');
  fs.writeFileSync(installer, 'installer');
  env.appHandler('marina:app-open-file')({}, installer);
  const outside = path.join(env.downloads, 'outside.dmg');
  fs.writeFileSync(outside, 'other');
  env.appHandler('marina:app-open-file')({}, outside);
  await Promise.resolve();
  assert.deepEqual(env.opened, [installer]);
});

test('test_m5_06_ac6_cli_launcher_reported_for_the_packaged_app', async () => {
  const env = makeElectron();
  await boot(env);
  const info = await env.handlers().get('marina:cli-info')();
  assert.equal(info.platform, process.platform);
  assert.equal(typeof info.file, 'string');
  assert.equal(typeof info.dir, 'string');
  assert.equal(typeof info.installed, 'boolean');
  assert.equal(info.available, false, 'a source checkout has no bundled CLI');
});

test('test_m5_09_ac9_cli_info_reads_the_login_shell_path', async () => {
  const env = makeElectron();
  const dir = launcherDirs({ platform: process.platform })[0];
  await boot(env, { cliPath: async () => [dir, '/usr/bin'].join(path.delimiter) });

  const info = await env.handlers().get('marina:cli-info')();
  assert.equal(info.onPath, true, 'the launcher directory is found through the login shell PATH');
  assert.ok(info.pathFix.includes(dir));
  if (process.platform === 'win32') assert.equal(info.rcFile, null);
  else assert.ok(path.isAbsolute(info.rcFile));
});

test('test_desktop_datadir_04_main_reports_the_full_data_directory', async () => {
  const env = makeElectron();
  env.app.isPackaged = true;
  const home = '/Users/tester/Library/Application Support/Marina';
  await boot(env, { home });

  const info = await env.handlers().get('marina:data-home')();
  assert.equal(info.home, home);
  assert.equal(info.packaged, true);
  assert.equal(info.overridden, false);
  assert.equal(info.pendingFrom, null);
  assert.ok(path.isAbsolute(info.defaultHome));
});

test('test_m5_08_ac8_file_picker_returns_the_chosen_package', async () => {
  const env = makeElectron();
  await boot(env);
  const picked = await env.handlers().get('marina:pick-file')();
  assert.equal(picked, '/tmp/mysql-8.4.11.tar.gz');
});

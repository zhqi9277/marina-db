// Renderer for the data directory window. The path input is the source of
// truth: what it shows is exactly the directory Marina will use.
const TEXT = {
  zh: {
    title: 'Marina 数据目录',
    titleMove: '更改 Marina 数据目录',
    lead: '数据库引擎与数据文件保存在这个目录，更新 Marina 不会删除。',
    leadMove: '数据会迁移到这个目录。保存后 Marina 自动重启并完成迁移，迁移期间不要运行数据库。',
    field: '数据目录（完整路径，可直接编辑）',
    browse: '浏览…',
    folderHint: '选择普通文件夹时会自动加一层 Marina 文件夹。',
    restore: '恢复默认位置',
    quit: '退出',
    confirm: '开始使用',
    confirmMove: '保存并重启',
    busy: '正在准备…',
    starting: '正在启动 Marina…',
    existing: '已有 Marina 数据，将直接使用',
    existingDetail: '引擎、数据库文件与配置都在这里',
    newDir: '将新建这个目录',
    newDirDetail: '确认后自动创建',
    nonEmpty: '这个目录已有其他内容',
    nonEmptyDetail: 'Marina 会写入 engines 与 data，不会删除现有文件',
    legacy: '检测到旧版 Marina 的数据，确认后会自动迁移到这里。',
    contents: '目录内容：engines 引擎 · data 数据库文件 · etc 配置 · logs 日志 · shims 命令',
    reason: {
      empty: '请填写数据目录',
      relative: '请填写完整路径，例如 /Users/你的用户名/Marina',
      'inside-app': '不能放在 Marina 应用目录内，更新应用时会连同数据一起删除',
      'not-a-directory': '这个位置是文件，请换成文件夹',
      unwritable: '这里没有写入权限，请换一个位置，或先创建上级目录',
      unknown: '这个目录暂时不能用，请换一个位置',
    },
    pathLabel: (value) => `完整路径：${value}`,
  },
  en: {
    title: 'Marina data directory',
    titleMove: 'Change Marina data directory',
    lead: 'Database engines and data files live in this directory. Updating Marina does not delete them.',
    leadMove: 'Data moves to this directory. Saving restarts Marina and completes the move; do not run databases meanwhile.',
    field: 'Data directory (full path, editable)',
    browse: 'Browse…',
    folderHint: 'A Marina folder is added when you pick a regular folder.',
    restore: 'Restore default',
    quit: 'Quit',
    confirm: 'Start using it',
    confirmMove: 'Save and restart',
    busy: 'Preparing…',
    starting: 'Starting Marina…',
    existing: 'Existing Marina data found, it will be used',
    existingDetail: 'Engines, database files and config are already here',
    newDir: 'This directory will be created',
    newDirDetail: 'Created automatically when you continue',
    nonEmpty: 'This directory already has other content',
    nonEmptyDetail: 'Marina writes engines and data here and leaves existing files alone',
    legacy: 'Older Marina data was found and will be moved here.',
    contents: 'Contents: engines · data · etc · logs · shims',
    reason: {
      empty: 'Enter a data directory',
      relative: 'Enter a full path, for example /Users/you/Marina',
      'inside-app': 'Keep data out of the Marina app directory; updating the app would delete it',
      'not-a-directory': 'That path is a file, choose a folder',
      unwritable: 'No write permission here; pick another location or create the parent folder first',
      unknown: 'This directory is not usable right now, pick another location',
    },
    pathLabel: (value) => `Full path: ${value}`,
  },
};

const el = (id) => document.getElementById(id);
const api = window.marinaSetup;

let state = null;
let busy = false;
let seq = 0;
let timer = null;

function text() {
  return TEXT[state?.zh ? 'zh' : 'en'];
}

function applyCopy() {
  const copy = text();
  document.documentElement.lang = state.zh ? 'zh-CN' : 'en';
  document.title = state.zh ? 'Marina 数据目录' : 'Marina data directory';
  el('title').textContent = state.mode === 'relocate' ? copy.titleMove : copy.title;
  el('lead').textContent = state.mode === 'relocate' ? copy.leadMove : copy.lead;
  el('fieldLabel').textContent = copy.field;
  el('browse').textContent = copy.browse;
  el('folderHint').textContent = copy.folderHint;
  el('folderHint').hidden = false;
  el('default').textContent = copy.restore;
  el('quit').textContent = copy.quit;
  el('contents').textContent = copy.contents;
  el('legacy').textContent = copy.legacy;
  el('legacy').hidden = !(state.mode === 'first' && state.legacy);
  el('confirm').textContent = state.mode === 'relocate' ? copy.confirmMove : copy.confirm;
}

function setBusy(next) {
  busy = next;
  const copy = text();
  el('path').disabled = next;
  el('browse').disabled = next;
  el('default').disabled = next;
  el('quit').disabled = next;
  el('confirm').disabled = next;
  el('confirm').textContent = next
    ? copy.busy
    : state.mode === 'relocate' ? copy.confirmMove : copy.confirm;
}

function showStatus(tone, main, detail = '') {
  const status = el('status');
  status.className = `status ${tone}`;
  el('statusMain').textContent = main;
  el('statusDetail').textContent = detail;
}

function render(result) {
  if (!result.ok) {
    showStatus('error', text().reason[result.reason] || text().reason.unknown);
    return;
  }
  if (result.initialized) {
    showStatus('ok', text().existing, `${text().pathLabel(result.path)} · ${text().existingDetail}`);
  } else if (result.exists && result.entries > 0) {
    showStatus('warn', text().nonEmpty, `${text().pathLabel(result.path)} · ${text().nonEmptyDetail}`);
  } else {
    showStatus('ok', text().newDir, `${text().pathLabel(result.path)} · ${text().newDirDetail}`);
  }
}

async function check() {
  if (busy) return;
  const id = ++seq;
  let result;
  try {
    result = await api.check(el('path').value);
  } catch {
    return;
  }
  if (id !== seq || busy) return;
  render(result);
}

function scheduleCheck() {
  clearTimeout(timer);
  timer = setTimeout(check, 120);
}

async function confirm() {
  if (busy) return;
  setBusy(true);
  const result = await api.confirm(el('path').value);
  if (result.ok) {
    showStatus('ok', text().starting, result.path);
    return;
  }
  setBusy(false);
  const reason = text().reason[result.reason] || text().reason.unknown;
  showStatus('error', reason);
}

async function boot() {
  state = await api.init();
  applyCopy();
  el('path').value = state.current || state.defaultHome;

  el('path').addEventListener('input', scheduleCheck);
  el('path').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      confirm();
    }
  });
  el('browse').addEventListener('click', async () => {
    const picked = await api.browse(el('path').value);
    if (!picked) return;
    el('path').value = picked;
    check();
  });
  el('default').addEventListener('click', () => {
    el('path').value = state.defaultHome;
    check();
  });
  el('quit').addEventListener('click', () => api.quit());
  el('confirm').addEventListener('click', confirm);

  await check();
  el('path').focus();
  el('path').select();
}

boot().catch((error) => {
  showStatus('error', String(error?.message || error));
});

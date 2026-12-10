export type EngineState = 'running' | 'degraded' | 'inactive' | 'port-busy' | 'unknown' | 'stopped' | 'absent';

export interface EngineRow {
  key: string;
  label: string;
  kind?: string;
  runtime?: RuntimeSpec | null;
  installed: string[];
  version?: string | null;
  major?: string | null;
  port?: number;
  pid?: number | null;
  state?: EngineState;
  runningVersion?: string | null;
  healthy?: boolean;
}

/** Engines that are not self-contained declare the JVM they need. */
export interface RuntimeSpec {
  kind: 'jre' | 'jdk';
  major: string;
}

export interface JavaFound {
  major: number;
  home: string;
}

export interface RuntimeCheck {
  required: number | null;
  found: JavaFound[];
  match: JavaFound | null;
}

export type JavaChoice = 'jre' | 'jdk' | { path: string };

export interface VersionRow {
  version: string;
  major: string;
  size?: number;
  sha256?: string;
  supported?: boolean;
  source?: string;
  urls?: string[];
  installed?: boolean;
  active?: boolean;
  kind?: string;
  java?: string;
  reason?: string;
}

export interface VersionIndex {
  engine: string;
  source: string;
  fetchedAt: string;
  versions: VersionRow[];
}

export interface ProgressEvent {
  type?: string;
  phase: 'start' | 'download' | 'verify' | 'done' | string;
  label: string;
  received: number;
  total: number;
  percent: number;
  speed: number;
  taskId?: string;
}

export interface ConnectionAccount {
  user?: string;
  password?: string;
  mode?: string;
  note?: string;
}

export interface ConnectionInfo {
  ref: string;
  key: string;
  label: string;
  version: string;
  host: string;
  port: number;
  endpoint: string | null;
  command: string | null;
  account: ConnectionAccount;
}

export interface DoctorRow {
  name: string;
  value: string;
  ok: boolean;
}

export interface ChangelogSection {
  title: string | null;
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string | null;
  sections: ChangelogSection[];
}

export interface AppInfo {
  name: string;
  version: string;
  electron: string | null;
  chrome: string | null;
  node: string;
  platform: string;
  arch: string;
  packaged: boolean;
  releasePage: string;
  downloadDir: string;
  changelog: ChangelogEntry[];
}

export interface AppEnvironment {
  runtime: string;
  node: string;
  platform: string;
  arch: string;
}

export interface DataHomeInfo {
  home: string | null;
  defaultHome: string;
  packaged: boolean;
  overridden: boolean;
  pendingFrom: string | null;
}

export interface UpdateAsset {
  name: string;
  url: string;
  size: number;
}

export interface UpdateRelease {
  tag: string;
  pageUrl: string;
  notes: string;
  publishedAt: string | null;
}

export interface UpdateCheck {
  current: string;
  latest: string | null;
  available: boolean;
  release: UpdateRelease | null;
  asset: UpdateAsset | null;
  error: string | null;
}

export interface DownloadResult {
  file: string;
  bytes: number;
  skipped: boolean;
}

export interface CliInfo {
  file: string;
  dir: string;
  installed: boolean;
  stale: boolean;
  onPath: boolean;
  available: boolean;
  exe: string;
  script: string | null;
  marinaHome: string | null;
  platform: string;
  rcFile: string | null;
  pathFix: string;
}

export interface CliInstallResult {
  file: string;
  changed: boolean;
  onPath: boolean;
  rcFile: string | null;
  pathFix: string;
  pathUpdated: boolean;
}

export interface InstallPayload {
  ref: string;
  port?: number | null;
  file?: string;
  force?: boolean;
  use?: boolean;
  java?: JavaChoice;
  taskId?: string;
}

export type SystemLogLevel = 'debug' | 'info' | 'success' | 'warn' | 'error';

export interface SystemLogEntry {
  id: number;
  at: string;
  level: SystemLogLevel;
  source: string;
  message: string;
}

export interface SystemLogResult {
  entries: SystemLogEntry[];
  levels: string[];
}

export interface DesktopApi {
  engines: () => Promise<{ engines: EngineRow[] }>;
  versions: (keys?: string[]) => Promise<{ engines: VersionIndex[] }>;
  install: (payload: InstallPayload) => Promise<Record<string, unknown>>;
  cancelInstall: (payload: { taskId: string }) => Promise<{ cancelled: boolean }>;
  runtimeCheck: (payload: { ref: string; major?: number | string }) => Promise<RuntimeCheck>;
  use: (payload: { ref: string; restart?: boolean }) => Promise<Record<string, unknown>>;
  remove: (payload: { ref: string; purge?: boolean }) => Promise<Record<string, unknown>>;
  start: (ref: string) => Promise<Record<string, unknown>>;
  stop: (ref: string) => Promise<Record<string, unknown>>;
  restart: (ref: string) => Promise<Record<string, unknown>>;
  status: (ref: string) => Promise<Record<string, unknown>>;
  logs: (ref: string, lines?: number) => Promise<{ ref: string; lines: number; text: string }>;
  connection: (ref: string) => Promise<ConnectionInfo>;
  changePort: (ref: string, port: number) => Promise<Record<string, unknown>>;
  changeAccount: (ref: string, user?: string, password?: string) => Promise<Record<string, unknown>>;
  autostartStatus: () => Promise<Record<string, unknown>>;
  autostartEnable: (refs: string[]) => Promise<Record<string, unknown>>;
  autostartDisable: (refs: string[]) => Promise<Record<string, unknown>>;
  doctor: () => Promise<DoctorRow[]>;
  environment: () => Promise<AppEnvironment>;
  appInfo: () => Promise<AppInfo>;
  dataHome: () => Promise<DataHomeInfo>;
  changeDataHome: () => Promise<{ changed: boolean; reason?: string }>;
  checkUpdate: (payload: { current: string; platform?: string; arch?: string }) => Promise<UpdateCheck>;
  downloadUpdate: (payload: { asset: UpdateAsset; dir: string }) => Promise<DownloadResult>;
  openRelease: (url: string) => void;
  openDownload: (file: string) => void;
  cliInfo: () => Promise<CliInfo>;
  installCli: () => Promise<CliInstallResult>;
  removeCli: () => Promise<{ file: string; removed: boolean }>;
  pickFile: () => Promise<string | null>;
  systemLogs: (query?: { level?: string; limit?: number }) => Promise<SystemLogResult>;
  clearSystemLogs: () => Promise<{ cleared: boolean }>;
  onProgress: (callback: (event: ProgressEvent) => void) => () => void;
  onLog: (callback: (entry: SystemLogEntry) => void) => () => void;
}

export interface WindowApi {
  platform: string;
  minimize: () => void;
  maximize: () => void;
  close: () => void;
}

declare global {
  interface Window {
    marinaDesktop?: DesktopApi;
    marinaWindow?: WindowApi;
  }
}

import type { DesktopApi } from './types';

function bridge(): DesktopApi {
  if (!window.marinaDesktop) throw new Error('Marina desktop bridge is unavailable');
  return window.marinaDesktop;
}

export const api = {
  engines: () => bridge().engines(),
  versions: (keys?: string[]) => bridge().versions(keys),
  install: (payload: Parameters<DesktopApi['install']>[0]) => bridge().install(payload),
  cancelInstall: (payload: Parameters<DesktopApi['cancelInstall']>[0]) => bridge().cancelInstall(payload),
  runtimeCheck: (payload: Parameters<DesktopApi['runtimeCheck']>[0]) => bridge().runtimeCheck(payload),
  use: (payload: Parameters<DesktopApi['use']>[0]) => bridge().use(payload),
  remove: (payload: Parameters<DesktopApi['remove']>[0]) => bridge().remove(payload),
  start: (ref: string) => bridge().start(ref),
  stop: (ref: string) => bridge().stop(ref),
  restart: (ref: string) => bridge().restart(ref),
  status: (ref: string) => bridge().status(ref),
  logs: (ref: string, lines = 80) => bridge().logs(ref, lines),
  connection: (ref: string) => bridge().connection(ref),
  changePort: (ref: string, port: number) => bridge().changePort(ref, port),
  changeAccount: (ref: string, user?: string, password?: string) => bridge().changeAccount(ref, user, password),
  autostartStatus: () => bridge().autostartStatus(),
  autostartEnable: (refs: string[]) => bridge().autostartEnable(refs),
  autostartDisable: (refs: string[]) => bridge().autostartDisable(refs),
  doctor: () => bridge().doctor(),
  environment: () => bridge().environment(),
  appInfo: () => bridge().appInfo(),
  dataHome: () => bridge().dataHome(),
  changeDataHome: () => bridge().changeDataHome(),
  checkUpdate: (payload: Parameters<DesktopApi['checkUpdate']>[0]) => bridge().checkUpdate(payload),
  downloadUpdate: (payload: Parameters<DesktopApi['downloadUpdate']>[0]) => bridge().downloadUpdate(payload),
  openRelease: (url: string) => bridge().openRelease(url),
  openDownload: (file: string) => bridge().openDownload(file),
  cliInfo: () => bridge().cliInfo(),
  installCli: () => bridge().installCli(),
  removeCli: () => bridge().removeCli(),
  pickFile: () => bridge().pickFile(),
  systemLogs: (query?: { level?: string; limit?: number }) => bridge().systemLogs(query),
  clearSystemLogs: () => bridge().clearSystemLogs(),
  onProgress: (callback: (event: import('./types').ProgressEvent) => void) => bridge().onProgress(callback),
  onLog: (callback: (entry: import('./types').SystemLogEntry) => void) => bridge().onLog(callback),
};

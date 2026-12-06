const DISABLED_VALUES = new Set(['0', 'false', 'off', 'no']);

export function updatesEnabled({ isPackaged, env = process.env } = {}) {
  if (!isPackaged) return false;
  return !DISABLED_VALUES.has(String(env.MARINA_DESKTOP_UPDATES || '').toLowerCase());
}

export async function setupUpdates({ app, env = process.env, logger = console } = {}) {
  if (!updatesEnabled({ isPackaged: app.isPackaged, env })) return null;
  try {
    const { autoUpdater } = await import('electron-updater');
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('error', (error) => {
      logger.warn(`[marina update] ${error.message}`);
    });
    autoUpdater.on('update-available', (info) => {
      logger.log(`[marina update] available ${info.version}`);
    });
    autoUpdater.on('update-not-available', () => {
      logger.log('[marina update] up to date');
    });
    autoUpdater.checkForUpdatesAndNotify().catch((error) => {
      logger.warn(`[marina update] ${error.message}`);
    });
    return autoUpdater;
  } catch (error) {
    logger.warn(`[marina update] disabled: ${error.message}`);
    return null;
  }
}

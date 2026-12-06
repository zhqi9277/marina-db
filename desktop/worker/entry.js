// Electron utilityProcess entry point: message in, structured response out.
import { handleMessage } from '../core/commands.js';
import { captureConsole, coreLogEvent } from '../../src/core/systemlog.js';
import { dirs } from '../../src/core/paths.js';
import { migrateHome } from '../../src/core/migrate.js';
import { refreshGeneratedPaths } from '../../src/runtime/rehome.js';
import { setOutputChannel } from '../../src/ui/console.js';

const port = process.parentPort;
const sink = {
  push: (entry) => {
    if (port) port.postMessage({ type: 'event', name: 'log', payload: entry });
  },
};

// core info/ok/warn/fail and worker console output both land in the desktop
// system log; stdout stays inherited for terminal visibility
setOutputChannel((event) => sink.push(coreLogEvent(event)));
captureConsole(sink, 'core');

const legacyHome = process.env.MARINA_LEGACY_HOME;
if (legacyHome) {
  let result;
  try {
    result = migrateHome(legacyHome, dirs.root);
    if (result.migrated) {
      const refreshed = refreshGeneratedPaths();
      console.log(`[marina] runtime moved to ${dirs.root} (${result.moved.length + result.copied.length} entries, ${refreshed.length} configs refreshed)`);
    }
    if (result.failed?.length) console.warn(`[marina] runtime migration incomplete: ${result.failed.join('; ')}`);
  } catch (error) {
    result = { migrated: false, reason: 'error', message: error.message };
    console.error(`[marina] runtime migration failed: ${error.message}`);
  }
  port?.postMessage({ type: 'event', name: 'runtime.migrated', payload: result });
}

console.log(`[marina worker] boot parentPort=${Boolean(port)}`);
if (port) {
  port.on('message', (messageEvent) => {
    const message = messageEvent.data;
    console.debug(`[marina worker] request ${message?.name}`);
    handleMessage(message, (event) => port.postMessage(event)).then((response) => {
      if (response) {
        console.debug(`[marina worker] response ${message?.id} ok=${response.ok}`);
        port.postMessage(response);
      }
    });
  });
}

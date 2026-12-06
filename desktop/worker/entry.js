// Electron utilityProcess entry point: message in, structured response out.
import { handleMessage } from '../core/commands.js';
import { captureConsole, coreLogEvent } from '../../src/core/systemlog.js';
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

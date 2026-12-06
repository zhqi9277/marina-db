// Electron utilityProcess entry point: message in, structured response out.
import { handleMessage } from '../core/commands.js';

const port = process.parentPort;
console.log(`[marina worker] boot parentPort=${Boolean(port)}`);
if (port) {
  port.on('message', (messageEvent) => {
    const message = messageEvent.data;
    console.log(`[marina worker] request ${message?.name}`);
    handleMessage(message, (event) => port.postMessage(event)).then((response) => {
      if (response) {
        console.log(`[marina worker] response ${message?.id} ok=${response.ok}`);
        port.postMessage(response);
      }
    });
  });
}

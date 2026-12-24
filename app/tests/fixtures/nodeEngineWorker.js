import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ENGINE = fileURLToPath(new URL('../../node_modules/stockfish/bin/stockfish-19-lite-single.js', import.meta.url));

export function createNodeEngineWorker() {
  const child = spawn(process.execPath, [ENGINE], { stdio: ['pipe', 'pipe', 'ignore'] });
  const worker = {
    child,
    terminated: false,
    postMessage: (command) => child.stdin.write(`${command}\n`),
    terminate() {
      worker.terminated = true;
      child.kill();
    },
  };
  child.stdin.on('error', () => {});
  createInterface({ input: child.stdout }).on('line', (data) => { if (!worker.terminated) worker.onmessage({ data }); });
  child.on('exit', () => { if (!worker.terminated) worker.onerror({ preventDefault() {} }); });
  return worker;
}

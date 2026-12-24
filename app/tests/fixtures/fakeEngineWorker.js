export class FakeEngineWorker {
  commands = [];
  terminated = false;

  constructor({ starts = true, onGo = (worker) => worker.finish(), onStop = (worker) => worker.finish() } = {}) {
    Object.assign(this, { starts, onGo, onStop });
  }

  postMessage(command) {
    this.commands.push(command);
    if (command === 'uci' && this.starts) this.say('uciok');
    if (command === 'isready') this.say('readyok');
    if (command.startsWith('go ')) this.onGo(this);
    if (command === 'stop') this.onStop(this);
  }

  say(...lines) {
    lines.forEach((data) => queueMicrotask(() => { if (!this.terminated) this.onmessage({ data }); }));
  }

  finish(...lines) {
    this.say(...lines, 'bestmove e2e4');
  }

  crash() {
    queueMicrotask(() => { if (!this.terminated) this.onerror({ preventDefault() {} }); });
  }

  terminate() {
    this.terminated = true;
  }
}

export function fakeFactory(...scripts) {
  const workers = [];
  const createWorker = () => {
    const worker = new FakeEngineWorker(scripts[Math.min(workers.length, scripts.length - 1)]);
    workers.push(worker);
    return worker;
  };
  return { createWorker, workers };
}

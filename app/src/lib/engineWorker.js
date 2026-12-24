const CRASHED = 'The engine stopped unexpectedly. Try again.';

export class EngineFailure extends Error {
  constructor(message, { timedOut = false } = {}) {
    super(message);
    this.name = 'EngineFailure';
    this.timedOut = timedOut;
  }
}

export function openEngineWorker(createWorker) {
  const worker = createWorker();
  let pending = null;
  let failure = null;

  const settle = (outcome, value) => {
    if (!pending) return;
    const request = pending;
    pending = null;
    clearTimeout(request.timer);
    request[outcome](value);
  };

  const fail = (error) => {
    failure ??= error;
    settle('reject', failure);
  };

  const limitWait = (ms) => {
    if (!pending) return;
    const { lateMessage } = pending;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(() => fail(new EngineFailure(lateMessage, { timedOut: true })), ms);
  };

  worker.onerror = (event) => {
    event?.preventDefault?.();
    fail(new EngineFailure(CRASHED));
  };

  worker.onmessage = ({ data }) => {
    if (!pending || typeof data !== 'string') return;
    if (data.includes('CRITICAL ERROR')) fail(new EngineFailure(CRASHED));
    else if (data.startsWith(pending.reply)) settle('resolve');
    else pending.onLine?.(data);
  };

  return {
    hasFailed: () => failure !== null,
    send: (command) => worker.postMessage(command),
    limitWait,
    request(commands, { reply, within, lateMessage, onLine }) {
      return new Promise((resolve, reject) => {
        pending = { reply, lateMessage, onLine, resolve, reject };
        limitWait(within);
        if (failure) settle('reject', failure);
        else commands.forEach((command) => worker.postMessage(command));
      });
    },
    close() {
      worker.terminate();
      fail(new EngineFailure(CRASHED));
    },
  };
}

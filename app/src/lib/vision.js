import { ReadingProblem } from './readingProblem.js';

const CRASHED = 'The board reader stopped unexpectedly. Try again.';

const openWorker = () => new Worker(new URL('../workers/vision.worker.js', import.meta.url), { type: 'module' });

export function createVision({ createWorker = openWorker } = {}) {
  let worker = null;
  let lastId = 0;
  const waiting = new Map();

  const close = () => {
    worker?.terminate();
    worker = null;
    waiting.forEach(({ reject }) => reject(new ReadingProblem(CRASHED)));
    waiting.clear();
  };

  const open = () => {
    if (worker) return;
    worker = createWorker();
    worker.onerror = (event) => {
      event?.preventDefault?.();
      close();
    };
    worker.onmessage = ({ data: { id, reading, problem } }) => {
      const request = waiting.get(id);
      waiting.delete(id);
      if (problem) request?.reject(new ReadingProblem(problem));
      else request?.resolve(reading);
    };
  };

  return {
    open,
    close,
    read(file) {
      open();
      const id = ++lastId;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, file });
      });
    },
  };
}

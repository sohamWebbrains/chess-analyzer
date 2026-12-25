import { assetUrl } from './assetUrl.js';
import { ReadingProblem } from './readingProblem.js';

const CRASHED = 'The board reader stopped unexpectedly. Try again.';

function openWorker() {
  const worker = new Worker(new URL('../workers/vision.worker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ modelUrl: assetUrl('model/squarenet.onnx') });
  return worker;
}

export function createVision({ createWorker = openWorker } = {}) {
  let worker = null;
  let lastId = 0;
  let loaded = 0;
  const waiting = new Map();
  const listeners = new Set();

  const setLoaded = (share) => {
    loaded = share;
    listeners.forEach((listener) => listener());
  };

  const close = () => {
    worker?.terminate();
    worker = null;
    waiting.forEach(({ reject }) => reject(new ReadingProblem(CRASHED, 'retry')));
    waiting.clear();
    setLoaded(null);
  };

  const open = () => {
    if (worker) return;
    worker = createWorker();
    worker.onerror = (event) => {
      event?.preventDefault?.();
      close();
    };
    worker.onmessage = ({ data: { share, id, reading, problem, next } }) => {
      if (share !== undefined) {
        setLoaded(share);
        return;
      }
      const request = waiting.get(id);
      waiting.delete(id);
      if (problem) request?.reject(new ReadingProblem(problem, next));
      else request?.resolve(reading);
    };
  };

  return {
    open,
    close,
    loadedShare: () => loaded,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read(file, drawn = null) {
      open();
      const id = ++lastId;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, file, drawn });
      });
    },
  };
}

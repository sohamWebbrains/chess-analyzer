import { expect, test } from 'vitest';
import { createVision } from '../../src/lib/vision.js';

function setup() {
  const workers = [];
  const vision = createVision({
    createWorker: () => {
      const worker = { sent: [], terminated: false, postMessage: (message) => worker.sent.push(message), terminate: () => { worker.terminated = true; } };
      workers.push(worker);
      return worker;
    },
  });
  return { vision, workers };
}

test('gives each file its own answer, in any order', async () => {
  const { vision, workers } = setup();
  const first = vision.read('first file');
  const second = vision.read('second file');
  const [worker] = workers;
  const [{ id: firstId }, { id: secondId }] = worker.sent;

  worker.onmessage({ data: { id: secondId, reading: 'second board' } });
  worker.onmessage({ data: { id: firstId, reading: 'first board' } });

  await expect(first).resolves.toBe('first board');
  await expect(second).resolves.toBe('second board');
  expect(workers).toHaveLength(1);
});

test('tells its listeners how much of the reader has loaded', () => {
  const { vision, workers } = setup();
  const shares = [];
  const unsubscribe = vision.subscribe(() => shares.push(vision.loadedShare()));
  vision.open();
  expect(vision.loadedShare()).toBe(0);

  workers[0].onmessage({ data: { share: 0.4 } });
  workers[0].onmessage({ data: { share: 1 } });
  unsubscribe();
  workers[0].onmessage({ data: { share: null } });
  expect(shares).toEqual([0.4, 1]);
  expect(vision.loadedShare()).toBeNull();
});

test('passes on a problem in plain words', async () => {
  const { vision, workers } = setup();
  const reading = vision.read('notes.txt');

  workers[0].onmessage({ data: { id: workers[0].sent[0].id, problem: 'That file is not an image.' } });

  await expect(reading).rejects.toThrow('That file is not an image.');
});

test('a crash rejects the waiting file, and the next one gets a new worker', async () => {
  const { vision, workers } = setup();
  const lost = vision.read('first file');

  workers[0].onerror({ preventDefault() {} });

  await expect(lost).rejects.toThrow('stopped unexpectedly');
  expect(workers[0].terminated).toBe(true);
  const next = vision.read('second file');
  workers[1].onmessage({ data: { id: workers[1].sent[0].id, reading: 'second board' } });
  await expect(next).resolves.toBe('second board');
});

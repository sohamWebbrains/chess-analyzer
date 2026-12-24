import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createEngine } from '../../src/lib/engine.js';
import { fakeFactory } from '../fixtures/fakeEngineWorker.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const OTHER = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
const info = (depth, rank, cp, move) => `info depth ${depth} seldepth 4 multipv ${rank} score cp ${cp} nodes 1 nps 1 time 1 pv ${move}`;
const batch = (depth) => [info(depth, 1, 30, 'e2e4'), info(depth, 2, 20, 'd2d4'), info(depth, 3, 10, 'g1f3')];
const answers = { onGo: (worker) => worker.finish(...batch(1)) };
const thinksForever = { onGo: (worker) => worker.say(...batch(1)) };
const crashes = { onGo: (worker) => worker.crash() };
const moves = (lines) => lines.map((line) => line.moves[0]);

const setUp = (...scripts) => {
  const { createWorker, workers } = fakeFactory(...scripts);
  return { engine: createEngine({ createWorker, startLimit: 5000, replyLimit: 1000 }), workers };
};
const settle = () => vi.advanceTimersByTimeAsync(0);
const outcome = (promise) => promise.then((lines) => ({ lines }), (error) => ({ error }));

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

describe('a normal search', () => {
  test('shakes hands, then searches', async () => {
    const { engine, workers } = setUp(answers);
    expect(moves(await engine.analyze(START, { ms: 1500 }))).toEqual(['e2e4', 'd2d4', 'g1f3']);
    expect(workers[0].commands).toEqual([
      'uci', 'setoption name MultiPV value 3', 'ucinewgame', 'isready', `position fen ${START}`, 'go movetime 1500',
    ]);
  });

  test('keeps one engine for later searches', async () => {
    const { engine, workers } = setUp(answers);
    await engine.analyze(START);
    await engine.analyze(OTHER);
    expect(workers).toHaveLength(1);
    expect(workers[0].commands.filter((command) => command === 'uci')).toHaveLength(1);
  });

  test('reports each finished depth while it thinks', async () => {
    const { engine } = setUp({ onGo: (worker) => worker.finish(...batch(1), ...batch(2)) });
    const depths = [];
    await engine.analyze(START, { onUpdate: ([best]) => depths.push(best.depth) });
    expect(depths).toEqual([1, 2]);
  });

  test('still reports progress when only one move is legal', async () => {
    const { engine } = setUp({ onGo: (worker) => worker.finish(info(1, 1, -900, 'h1g1')) });
    const onUpdate = vi.fn();
    await engine.analyze('7k/8/8/8/8/8/3q4/7K w - - 0 1', { onUpdate });
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  test('refuses an impossible position without starting the engine', async () => {
    const { engine, workers } = setUp(answers);
    await expect(engine.analyze('8/8/8/3Q4/8/8/8/8 w - - 0 1')).rejects.toThrow('White has no king');
    expect(workers).toHaveLength(0);
  });
});

describe('cancelling', () => {
  test('stop returns the moves found so far', async () => {
    const { engine, workers } = setUp(thinksForever);
    const search = engine.analyze(START, { ms: 60_000 });
    await settle();
    engine.stop();
    expect(moves(await search)).toEqual(['e2e4', 'd2d4', 'g1f3']);
    expect(workers[0].commands.at(-1)).toBe('stop');
  });

  test('stop before the search begins returns no moves', async () => {
    const { engine } = setUp(answers);
    const search = engine.analyze(START);
    engine.stop();
    expect(await search).toEqual([]);
  });

  test('stop with nothing running does nothing', () => {
    const { engine, workers } = setUp(answers);
    engine.stop();
    expect(workers).toHaveLength(0);
  });

  test('a new search replaces the old one, whose results never appear', async () => {
    const late = [info(9, 1, 99, 'a2a3'), info(9, 2, 98, 'b2b3'), info(9, 3, 97, 'c2c3')];
    let searches = 0;
    const { engine, workers } = setUp({
      onGo: (worker) => { searches += 1; if (searches === 2) worker.finish(info(1, 1, 5, 'e2e3')); },
      onStop: (worker) => worker.finish(...late),
    });
    const oldUpdate = vi.fn();
    const old = outcome(engine.analyze(START, { ms: 60_000, onUpdate: oldUpdate }));
    await settle();
    const current = engine.analyze(OTHER);
    expect((await old).error.name).toBe('AbortError');
    expect(moves(await current)).toEqual(['e2e3']);
    expect(oldUpdate).not.toHaveBeenCalled();
    expect(workers).toHaveLength(1);
  });

  test('only the last of several quick requests is searched', async () => {
    const { engine, workers } = setUp(answers);
    const [first, second, third] = [START, START, OTHER].map((fen) => outcome(engine.analyze(fen)));
    expect((await first).error.name).toBe('AbortError');
    expect((await second).error.name).toBe('AbortError');
    expect((await third).lines).toHaveLength(3);
    expect(workers[0].commands.filter((command) => command.startsWith('position'))).toEqual([`position fen ${OTHER}`]);
  });

  test('an engine that ignores stop is replaced', async () => {
    const { engine, workers } = setUp({ ...thinksForever, onStop: () => {} }, answers);
    const old = outcome(engine.analyze(START, { ms: 60_000 }));
    await settle();
    const current = engine.analyze(OTHER);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await old).error.name).toBe('AbortError');
    expect(await current).toHaveLength(3);
    expect(workers.map(({ terminated }) => terminated)).toEqual([true, false]);
  });

  test('close ends the search and the engine', async () => {
    const { engine, workers } = setUp(thinksForever);
    const search = outcome(engine.analyze(START));
    await settle();
    engine.close();
    expect((await search).error.name).toBe('AbortError');
    expect(workers[0].terminated).toBe(true);
  });
});

describe('time limits', () => {
  test('gives up on a silent engine and starts a new one next time', async () => {
    const { engine, workers } = setUp({ onGo: () => {} }, answers);
    const search = outcome(engine.analyze(START, { ms: 2000 }));
    await vi.advanceTimersByTimeAsync(2999);
    expect(workers[0].terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await search).error.message).toMatch('took too long');
    expect(workers[0].terminated).toBe(true);
    expect(await engine.analyze(START)).toHaveLength(3);
  });

  test('keeps the moves already found when the engine never finishes', async () => {
    const { engine } = setUp(thinksForever);
    const search = engine.analyze(START, { ms: 2000 });
    await vi.advanceTimersByTimeAsync(3000);
    expect(await search).toHaveLength(3);
  });

  test('says so when the engine never starts', async () => {
    const { engine, workers } = setUp({ starts: false });
    const search = outcome(engine.analyze(START));
    await vi.advanceTimersByTimeAsync(5000);
    expect((await search).error.message).toMatch('did not start');
    expect(workers).toHaveLength(1);
  });
});

describe('crashes', () => {
  test('restarts once and finishes the same search', async () => {
    const { engine, workers } = setUp(crashes, answers);
    expect(await engine.analyze(START)).toHaveLength(3);
    expect(workers.map(({ terminated }) => terminated)).toEqual([true, false]);
    expect(workers[1].commands).toContain(`position fen ${START}`);
  });

  test('treats a critical error message as a crash', async () => {
    const { engine, workers } = setUp({ onGo: (worker) => worker.finish('info string CRITICAL ERROR: failed') }, answers);
    expect(await engine.analyze(START)).toHaveLength(3);
    expect(workers).toHaveLength(2);
  });

  test('reports a second crash, and the next search still works', async () => {
    const { engine, workers } = setUp(crashes, crashes, answers);
    await expect(engine.analyze(START)).rejects.toThrow('stopped unexpectedly');
    expect(await engine.analyze(START)).toHaveLength(3);
    expect(workers).toHaveLength(3);
  });

  test('replaces an engine that crashed between searches', async () => {
    const { engine, workers } = setUp(answers);
    await engine.analyze(START);
    workers[0].crash();
    await settle();
    expect(await engine.analyze(START)).toHaveLength(3);
    expect(workers).toHaveLength(2);
  });

  test('reports an engine that finishes without any move', async () => {
    const { engine } = setUp({ onGo: (worker) => worker.finish() });
    await expect(engine.analyze(START)).rejects.toThrow('found no move');
  });
});

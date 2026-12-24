import { Chess } from 'chess.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createEngine } from '../../src/lib/engine.js';
import { createNodeEngineWorker } from '../fixtures/nodeEngineWorker.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
let engine;
let workers;

beforeEach(() => {
  workers = [];
  engine = createEngine({
    createWorker: () => {
      const worker = createNodeEngineWorker();
      workers.push(worker);
      return worker;
    },
  });
});
afterEach(() => engine.close());

const searching = (fen, options) => new Promise((resolve) => {
  const result = engine.analyze(fen, { ...options, onUpdate: () => resolve({ result }) });
  result.catch(() => {});
});

test('finds three different legal moves', async () => {
  const lines = await engine.analyze(START, { ms: 400 });
  expect(lines.map(({ rank }) => rank)).toEqual([1, 2, 3]);
  expect(new Set(lines.map(({ moves }) => moves[0])).size).toBe(3);
  const legal = new Chess(START).moves({ verbose: true }).map(({ lan }) => lan);
  lines.forEach(({ moves }) => expect(legal).toContain(moves[0]));
});

test.each([
  ['White mates', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1', 'h5f7', 1],
  ['Black mates', 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 1', 'd8h4', -1],
])('%s in one', async (_, fen, move, mate) => {
  const [best] = await engine.analyze(fen, { ms: 300 });
  expect(best).toMatchObject({ rank: 1, mate, cp: null });
  expect(best.moves[0]).toBe(move);
});

test('gives one line when only one move is legal', async () => {
  const lines = await engine.analyze('7k/8/8/8/8/8/3q4/7K w - - 0 1', { ms: 200 });
  expect(lines).toHaveLength(1);
  expect(lines[0].moves[0]).toBe('h1g1');
});

test('stops early and keeps its moves', async () => {
  const { result } = await searching(START, { ms: 60_000 });
  engine.stop();
  expect(await result).toHaveLength(3);
});

test('answers the new position after the old one is replaced', async () => {
  const { result: old } = await searching(START, { ms: 60_000 });
  const [best] = await engine.analyze('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1', { ms: 200 });
  await expect(old).rejects.toThrow('newer analysis');
  expect(best.moves[0]).toBe('a1a8');
  expect(workers).toHaveLength(1);
});

test('recovers when the engine process dies', async () => {
  const { result } = await searching(START, { ms: 1000 });
  workers[0].child.kill('SIGKILL');
  expect(await result).toHaveLength(3);
  expect(workers).toHaveLength(2);
});

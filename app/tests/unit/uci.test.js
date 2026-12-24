import { describe, expect, test } from 'vitest';
import { createLineCollector, parseInfo } from '../../src/lib/uci.js';

const info = (depth, rank, score, moves) =>
  `info depth ${depth} seldepth 9 multipv ${rank} score ${score} nodes 672 nps 1103 hashfull 0 time 609 pv ${moves}`;

describe('parseInfo', () => {
  test('reads a normal line', () => {
    expect(parseInfo(info(12, 2, 'cp 48', 'e2e4 e7e5 g1f3'), 'w'))
      .toEqual({ rank: 2, moves: ['e2e4', 'e7e5', 'g1f3'], cp: 48, mate: null, depth: 12 });
  });

  test.each([
    ['w', 'cp 48', { cp: 48, mate: null }],
    ['b', 'cp 48', { cp: -48, mate: null }],
    ['b', 'cp 0', { cp: 0, mate: null }],
    ['w', 'mate 3', { cp: null, mate: 3 }],
    ['w', 'mate -2', { cp: null, mate: -2 }],
    ['b', 'mate 3', { cp: null, mate: -3 }],
    ['b', 'mate -2', { cp: null, mate: 2 }],
  ])('scores from White\'s side when %s is to move: %s', (turn, score, expected) => {
    expect(parseInfo(info(5, 1, score, 'e2e4'), turn)).toMatchObject(expected);
  });

  test('keeps promotions and Windows line endings intact', () => {
    expect(parseInfo(`${info(5, 1, 'cp 900', 'a7a8q b2b1n')}\r`, 'w').moves).toEqual(['a7a8q', 'b2b1n']);
  });

  test.each([
    info(4, 2, 'cp 25 upperbound', 'e2e3 e7e6'),
    info(4, 2, 'cp 25 lowerbound', 'e2e3 e7e6'),
    'info depth 0 score mate 0',
    'info depth 20 currmove e2e4 currmovenumber 1',
    'info string Network replica 1: Local memory.',
    'bestmove e2e4 ponder e7e5',
    '',
  ])('skips "%s"', (line) => {
    expect(parseInfo(line, 'w')).toBeNull();
  });
});

describe('createLineCollector', () => {
  const line = (rank, move, cp, depth = 1) => ({ rank, moves: [move], cp, mate: null, depth });
  const summary = (collector) => collector.lines().map(({ rank, moves, depth }) => [rank, moves[0], depth]);

  test('says when a full set of lines has arrived', () => {
    const collector = createLineCollector(3, 'w');
    expect([line(1, 'e2e4', 30), line(2, 'd2d4', 20), line(3, 'g1f3', 10)].map(collector.add)).toEqual([false, false, true]);
    expect(summary(collector)).toEqual([[1, 'e2e4', 1], [2, 'd2d4', 1], [3, 'g1f3', 1]]);
  });

  test('never lists a move twice when the search is cut off half way through a depth', () => {
    const collector = createLineCollector(3, 'w');
    [line(1, 'e2e4', 30), line(2, 'd2d4', 20), line(3, 'g1f3', 10), line(1, 'd2d4', 35, 2)].forEach(collector.add);
    expect(summary(collector)).toEqual([[1, 'd2d4', 2], [2, 'e2e4', 1], [3, 'g1f3', 1]]);
  });

  test('keeps the last full set until the next best move is known', () => {
    const collector = createLineCollector(2, 'w');
    [line(1, 'e2e4', 30), line(2, 'd2d4', 20), line(2, 'g1f3', 25, 2)].forEach(collector.add);
    expect(summary(collector)).toEqual([[1, 'e2e4', 1], [2, 'd2d4', 1]]);
  });

  test('ranks the other moves for Black by the lowest score, mates first', () => {
    const collector = createLineCollector(4, 'b');
    [line(1, 'd8h4', null), line(2, 'a7a6', 50), line(3, 'b7b6', -80), { ...line(4, 'g7g5', null), mate: 2 }]
      .map((entry) => (entry.moves[0] === 'd8h4' ? { ...entry, mate: -1 } : entry)).forEach(collector.add);
    expect(collector.lines().map(({ moves }) => moves[0])).toEqual(['d8h4', 'b7b6', 'a7a6', 'g7g5']);
  });
});

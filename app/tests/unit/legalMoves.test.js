import { expect, test } from 'vitest';
import { isPromotion, targetsFrom } from '../../src/lib/legalMoves.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PROMOTING = '3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1';

test('lists where a piece can go, each square once', () => {
  expect(targetsFrom(START, 'g1').sort()).toEqual(['f3', 'h3']);
  expect(targetsFrom(PROMOTING, 'e7').sort()).toEqual(['d8', 'e8']);
});

test('has nothing for empty squares, blocked pieces and the other side', () => {
  for (const square of ['e4', 'a1', 'e7']) expect(targetsFrom(START, square)).toEqual([]);
});

test('knows when a pawn is promoted', () => {
  expect(isPromotion(PROMOTING, 'e7', 'd8')).toBe(true);
  expect(isPromotion(PROMOTING, 'e1', 'e2')).toBe(false);
  expect(isPromotion(START, 'e2', 'e4')).toBe(false);
});

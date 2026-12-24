import { expect, test } from 'vitest';
import { possibleCastling, problem, toFen } from '../../src/lib/position.js';

const START = [...'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'];
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('reads the starting position the same way from either side of the board', () => {
  const fromWhite = toFen(START, { bottom: 'w', turn: 'w', castling: possibleCastling(START, 'w') });
  const flipped = [...START].reverse();
  const fromBlack = toFen(flipped, { bottom: 'b', turn: 'w', castling: possibleCastling(flipped, 'b') });

  expect(fromWhite).toBe(START_FEN);
  expect(fromBlack).toBe(START_FEN);
  expect(problem(START_FEN)).toBeNull();
});

import { describe, expect, test } from 'vitest';
import { guessBottom, PIECES, settlePieces } from '../../src/lib/boardRules.js';

const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';

const sure = (piece, chance = 0.97) => PIECES.map((other) => (other === piece ? chance : (1 - chance) / 12));
const mixed = (chances) => PIECES.map((piece) => chances[piece] ?? 0.001);
const read = (board, changes = {}) => [...board].map((piece, square) => changes[square] ?? sure(piece));
const letters = (squares) => squares.map(({ piece }) => piece).join('');

describe('settlePieces', () => {
  test('keeps a board that already follows the rules', () => {
    expect(letters(settlePieces(read(START)))).toBe(START);
  });

  test('turns the weaker of two kings into its next best piece', () => {
    const squares = settlePieces(read(START, { 59: mixed({ K: 0.5, Q: 0.45 }) }));

    expect(letters(squares)).toBe(START);
    expect(squares[59]).toEqual({ piece: 'Q', confidence: 0.45 });
  });

  test('finds a king that was read as something else', () => {
    expect(letters(settlePieces(read(START, { 4: mixed({ q: 0.6, k: 0.35 }) })))).toBe(START);
  });

  test('fixes a king read in the wrong colour', () => {
    expect(letters(settlePieces(read(START, { 60: mixed({ k: 0.55, K: 0.4 }) })))).toBe(START);
  });

  test('never leaves a pawn on the first or last row', () => {
    const squares = settlePieces(read(START, { 2: mixed({ p: 0.5, b: 0.45 }), 58: mixed({ P: 0.5, B: 0.45 }) }));

    expect(letters(squares)).toBe(START);
  });
});

describe('guessBottom', () => {
  test('White at the bottom', () => expect(guessBottom([...START])).toBe('w'));
  test('Black at the bottom', () => expect(guessBottom([...START].reverse())).toBe('b'));
});

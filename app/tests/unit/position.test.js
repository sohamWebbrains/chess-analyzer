import { describe, expect, test } from 'vitest';
import { enPassantSquares, fromFen, possibleCastling, problem, toFen } from '../../src/lib/position.js';

const START = [...'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'];
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const flip = (pieces) => [...pieces].reverse();

describe('toFen', () => {
  test('gives the same FEN from either side of the board', () => {
    expect(toFen(START, { bottom: 'w', turn: 'w', castling: 'KQkq' })).toBe(START_FEN);
    expect(toFen(flip(START), { bottom: 'b', turn: 'w', castling: 'KQkq' })).toBe(START_FEN);
  });

  test('writes the side to move, no castling and the en passant square', () => {
    expect(toFen(START, { bottom: 'w', turn: 'b', enPassant: 'e3' }))
      .toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b - e3 0 1');
  });
});

describe('fromFen', () => {
  const fens = [
    START_FEN,
    'r3k2r/8/8/8/8/8/8/R3K2R b Kq - 0 1',
    '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1',
    '4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1',
  ];

  test.each(fens)('round trips %s from both sides', (fen) => {
    for (const bottom of ['w', 'b']) {
      const position = fromFen(fen, bottom);
      expect(position.bottom).toBe(bottom);
      expect(toFen(position.pieces, position)).toBe(fen);
    }
  });

  test('turns the board around when Black is at the bottom', () => {
    expect(fromFen(START_FEN, 'w').pieces).toEqual(START);
    expect(fromFen(START_FEN, 'b').pieces).toEqual(flip(START));
  });

  test('fills in what a board-only FEN leaves out', () => {
    expect(fromFen(`  ${START_FEN.split(' ')[0]}\n`)).toMatchObject({ turn: 'w', castling: 'KQkq', enPassant: '' });
  });

  test('drops castling and en passant that the board does not allow', () => {
    expect(fromFen('4k3/8/8/3P4/8/8/8/4K2R w KQkq e6 0 1')).toMatchObject({ castling: 'K', enPassant: '' });
  });

  test.each([
    ['hello', /8 rows/],
    ['8/8/8/8/8/8/8 w - - 0 1', /8 rows/],
    ['8/8/9/8/8/8/8/8 w - - 0 1', /Row 3/],
    ['8/8/8/8/ppppppp/8/8/8 w - - 0 1', /Row 5/],
    ['8/8/8/8/8/8/8/xxxxxxxx w - - 0 1', /Row 8/],
    ['8/8/8/8/8/8/8/8 x - - 0 1', /side to move/],
  ])('explains what is wrong with "%s"', (text, message) => {
    expect(() => fromFen(text)).toThrow(message);
  });
});

describe('possibleCastling', () => {
  const BOTH_SIDES = [...`r...k..r${'.'.repeat(48)}R...K..R`];
  const without = (...squares) => BOTH_SIDES.map((piece, index) => (squares.includes(index) ? '.' : piece));

  test.each([
    ['everything at home', without(), 'KQkq'],
    ['White h-rook gone', without(63), 'Qkq'],
    ['White a-rook gone', without(56), 'Kkq'],
    ['Black h-rook gone', without(7), 'KQq'],
    ['Black a-rook gone', without(0), 'KQk'],
    ['White king gone', without(60), 'kq'],
    ['Black king gone', without(4), 'KQ'],
    ['both kings gone', without(4, 60), ''],
    ['enemy rooks in the corners', BOTH_SIDES.map((piece) => ({ R: 'r', r: 'R' })[piece] ?? piece), ''],
  ])('%s', (_, pieces, expected) => {
    expect(possibleCastling(pieces, 'w')).toBe(expected);
    expect(possibleCastling(flip(pieces), 'b')).toBe(expected);
  });
});

describe('enPassantSquares', () => {
  test.each([
    ['White can take on e6', '4k3/8/8/3Pp3/8/8/8/4K3 w', ['e6']],
    ['Black can take on e3', '4k3/8/8/8/3pP3/8/8/4K3 b', ['e3']],
    ['two choices', '4k3/8/8/2pPp3/8/8/8/4K3 w', ['c6', 'e6']],
    ['edge files', '4k3/8/8/pP4Pp/8/8/8/4K3 w', ['a6', 'h6']],
    ['no enemy pawn beside', '4k3/8/8/3P4/8/8/8/4K3 w', []],
    ['a knight beside, not a pawn', '4k3/8/8/3Pn3/8/8/8/4K3 w', []],
    ['the pawn could not have come from e7', '4k3/4p3/8/3Pp3/8/8/8/4K3 w', []],
    ['the square passed over is occupied', '4k3/8/4n3/3Pp3/8/8/8/4K3 w', []],
    ['taking would expose the king', '4k3/8/8/K2Pp2r/8/8/8/8 w', []],
    ['the other side is to move', '4k3/8/8/3Pp3/8/8/8/4K3 b', []],
  ])('%s', (_, fen, expected) => {
    for (const bottom of ['w', 'b']) {
      const { pieces, turn } = fromFen(fen, bottom);
      expect(enPassantSquares(pieces, { bottom, turn })).toEqual(expected);
    }
  });
});

describe('problem', () => {
  test.each([
    ['the starting position', START_FEN],
    ['a check on the side to move', '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1'],
    ['three queens with six pawns', '4k3/8/8/8/8/8/PPPPPP2/QQQ1K3 w - - 0 1'],
    ['three knights with seven pawns', '4k3/8/8/8/8/8/PPPPPPP1/1NNNK3 w - - 0 1'],
  ])('accepts %s', (_, fen) => {
    expect(problem(fen)).toBeNull();
  });

  test.each([
    ['no White king', '4k3/8/8/8/8/8/8/8 w - - 0 1', /White has no king/],
    ['no Black king', '8/8/8/8/8/8/8/4K3 w - - 0 1', /Black has no king/],
    ['two White kings', '4k3/8/8/8/8/8/8/K3K3 w - - 0 1', /White has 2 kings/],
    ['nine pawns', '4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1', /White has 9 pawns/],
    ['a third knight with all eight pawns', '4k3/8/8/8/8/8/PPPPPPPP/1NNNK3 w - - 0 1', /White has more pieces/],
    ['too many Black queens', 'qqqqkqqq/qqq5/8/8/8/8/8/4K3 w - - 0 1', /Black has more pieces/],
    ['a pawn on the last row', 'P3k3/8/8/8/8/8/8/4K3 w - - 0 1', /first or last row/],
    ['the waiting side in check', '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1', /Black is in check, but it is White's turn/],
    ['kings side by side', '8/8/8/3kK3/8/8/8/8 w - - 0 1', /in check/],
    ['checkmate', '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', /checkmate. White has won/],
    ['checkmate of White', '8/8/8/8/8/6k1/6q1/7K w - - 0 1', /checkmate. Black has won/],
    ['stalemate', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', /stalemate. Black has no legal move/],
    ['text that is not a FEN', 'hello', /not a FEN/],
    ['missing fields', '4k3/8/8/8/8/8/8/4K3 w', /six space-delimited fields/],
  ])('explains %s', (_, fen, message) => {
    expect(problem(fen)).toMatch(message);
  });
});

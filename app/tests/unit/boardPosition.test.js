import { describe, expect, test } from 'vitest';
import {
  chooseTurn, clearBoard, enPassantChoices, fenOf, issueOf, placePiece, playMove, positionFromFen, positionFromReading, relabelBoard, rotateBoard, toggleCastling, unsureSquares,
} from '../../src/lib/boardPosition.js';
import { fromFen } from '../../src/lib/position.js';
import { squareIndex } from '../../src/lib/squares.js';

const load = (fen, bottom) => positionFromFen(fromFen(fen, bottom));
const place = (position, square, piece) => placePiece(position, squareIndex(square, position.bottom), piece);
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

test('a reading keeps its doubts and leaves an unknown side to move open', () => {
  const squares = fromFen(CASTLES).pieces.map((piece, square) => ({ piece, confidence: square === 4 ? 0.6 : 0.99 }));
  const position = positionFromReading({ squares, bottom: 'w', turn: null });
  expect(position).toMatchObject({ turn: '', castling: 'KQkq', enPassant: '' });
  expect(unsureSquares(position)).toEqual([4]);
});

describe('placePiece', () => {
  test('changes one square and makes it sure', () => {
    const position = { ...load(CASTLES), confidence: Array(64).fill(0.5) };
    const next = place(position, 'e4', 'P');
    expect(fenOf(next)).toBe('r3k2r/8/8/8/4P3/8/8/R3K2R w KQkq - 0 1');
    expect(unsureSquares(next)).toHaveLength(63);
  });

  test('confirms an unsure piece by placing it again, and otherwise changes nothing', () => {
    const sure = load(CASTLES);
    expect(place(sure, 'e1', 'K')).toBe(sure);
    const unsure = { ...sure, confidence: sure.confidence.with(60, 0.5) };
    expect(unsureSquares(place(unsure, 'e1', 'K'))).toEqual([]);
  });

  test('keeps castling the user switched off', () => {
    const position = toggleCastling(load(CASTLES), 'K');
    expect(position.castling).toBe('Qkq');
    expect(place(position, 'e4', 'P').castling).toBe('Qkq');
  });

  test('drops castling when the rook goes, and offers it when one appears', () => {
    const without = place(load(CASTLES), 'h1', '.');
    expect(without.castling).toBe('Qkq');
    expect(place(without, 'h1', 'R').castling).toBe('KQkq');
  });

  test('drops en passant when its pawn goes', () => {
    const position = load('4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1');
    expect(position.enPassant).toBe('e6');
    expect(place(position, 'a2', 'P').enPassant).toBe('e6');
    expect(place(position, 'e5', '.').enPassant).toBe('');
  });
});

test('changing the side to move drops en passant', () => {
  const position = chooseTurn(load('4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1'), 'b');
  expect(position).toMatchObject({ turn: 'b', enPassant: '' });
  expect(enPassantChoices({ ...position, turn: '' })).toEqual([]);
});

test('clearing leaves an empty board, once', () => {
  const cleared = clearBoard(load(CASTLES));
  expect(fenOf(cleared)).toBe('8/8/8/8/8/8/8/8 w - - 0 1');
  expect(clearBoard(cleared)).toBe(cleared);
});

test('relabelling turns the position around, rotating only turns the view', () => {
  const position = load('4k3/8/8/8/8/8/P7/4K2R w K - 0 1');
  expect(fenOf(rotateBoard(position))).toBe('4k3/8/8/8/8/8/P7/4K2R w K - 0 1');
  expect(rotateBoard(position).pieces).toEqual(position.pieces.toReversed());
  expect(fenOf(relabelBoard(position))).toBe('R2K4/7P/8/8/8/8/8/3k4 w - - 0 1');
});

describe('playMove', () => {
  test.each([
    ['a pawn move that allows en passant', '4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1', 'e2e4', '4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1'],
    ['taking en passant', '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1', 'd5e6', '4k3/8/4P3/8/8/8/8/4K3 b - - 0 1'],
    ['castling', CASTLES, 'e1g1', 'r3k2r/8/8/8/8/8/8/R4RK1 b kq - 0 1'],
    ['a promotion', '7k/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7e8n', '4N2k/8/8/8/8/8/8/4K3 b - - 0 1'],
  ])('%s, seen from both sides', (_, before, move, after) => {
    for (const bottom of ['w', 'b']) {
      const next = playMove(load(before, bottom), move);
      expect(fenOf(next)).toBe(after);
      expect(next.bottom).toBe(bottom);
    }
  });

  test('makes only the squares it touches sure', () => {
    const position = { ...load(CASTLES), confidence: Array(64).fill(0.5) };
    expect(unsureSquares(playMove(position, 'e1g1'))).toHaveLength(60);
  });
});

describe('issueOf', () => {
  const unknownTurn = (fen) => ({ ...load(fen), turn: '' });

  test('reports a wrong board before the side to move is known', () => {
    expect(issueOf(unknownTurn('4k3/8/8/8/8/8/8/8 w - - 0 1'))).toMatch(/White has no king/);
  });

  test('waits for the side to move when the answer depends on it', () => {
    const position = unknownTurn('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1');
    expect(issueOf(position)).toBeNull();
    expect(issueOf(chooseTurn(position, 'w'))).toMatch(/Black is in check/);
    expect(issueOf(chooseTurn(position, 'b'))).toBeNull();
  });
});

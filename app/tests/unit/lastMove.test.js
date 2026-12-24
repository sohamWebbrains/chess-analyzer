import { describe, expect, test } from 'vitest';
import { findHighlights, sideToMove } from '../../src/lib/lastMove.js';
import { drawBoard } from '../fixtures/drawBoard.js';

const AFTER_E4 = 'rnbqkbnrpppppppp....................P...........PPPP.PPPRNBQKBNR';
const WHITE_IN_CHECK = '....k...............................r.......................K...';
const LIGHT_MARK = [205, 210, 107];
const DARK_MARK = [170, 162, 58];
const view = { width: 512, height: 512, box: { x: 0, y: 0, size: 512 } };

describe('findHighlights', () => {
  test('finds the two marked squares', () => {
    expect(findHighlights(drawBoard({ ...view, tints: { 36: LIGHT_MARK, 52: LIGHT_MARK } }))).toEqual([36, 52]);
  });

  test('finds marks on both square colours', () => {
    expect(findHighlights(drawBoard({ ...view, tints: { 28: DARK_MARK, 36: LIGHT_MARK } }))).toEqual([28, 36]);
  });

  test('finds nothing on a plain board', () => {
    expect(findHighlights(drawBoard(view))).toEqual([]);
  });
});

describe('sideToMove', () => {
  test('White moved, so Black is next', () => expect(sideToMove([...AFTER_E4], 'w', [36, 52])).toBe('b'));
  test('the same board seen from the Black side', () => expect(sideToMove([...AFTER_E4].reverse(), 'b', [11, 27])).toBe('b'));
  test('a side in check must move', () => expect(sideToMove([...WHITE_IN_CHECK], 'w', [])).toBe('w'));
  test('check agrees with the last move', () => expect(sideToMove([...WHITE_IN_CHECK], 'w', [36, 39])).toBe('w'));
  test('asks when check and the last move disagree', () => expect(sideToMove([...WHITE_IN_CHECK], 'w', [59, 60])).toBeNull());
  test('asks when nothing is marked', () => expect(sideToMove([...AFTER_E4], 'w', [])).toBeNull());
  test('asks when more than two squares are marked', () => expect(sideToMove([...AFTER_E4], 'w', [20, 36, 52])).toBeNull());
  test('asks when both marked squares hold pieces', () => expect(sideToMove([...AFTER_E4], 'w', [1, 36])).toBeNull());
  test('asks when both marked squares are empty', () => expect(sideToMove([...AFTER_E4], 'w', [20, 52])).toBeNull());
});

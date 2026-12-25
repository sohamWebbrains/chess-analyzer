import { expect, test } from 'vitest';
import { findBoard, MIN_SCORE } from '../../src/lib/findBoard.js';
import { placeBoard } from '../../src/lib/placeBoard.js';
import { drawBoard } from '../fixtures/drawBoard.js';

const BOX = { x: 210, y: 90, size: 400 };
const FAINT = { light: [200, 200, 200], dark: [190, 190, 190] };

test.each([
  ['too large', { x: 190, y: 75, size: 440 }],
  ['too small', { x: 230, y: 105, size: 365 }],
  ['to one side', { x: 185, y: 110, size: 400 }],
])('snaps a square drawn %s to a board too faint to find alone', (_, drawn) => {
  const picture = drawBoard({ width: 800, height: 600, box: BOX, ...FAINT });
  expect(findBoard(picture).score).toBeLessThan(MIN_SCORE);

  const board = placeBoard(picture, drawn);
  for (const key of ['x', 'y', 'size']) expect(Math.abs(board[key] - BOX[key])).toBeLessThan(3);
});

test('uses the square as drawn when no board shows inside it', () => {
  const blank = drawBoard({ width: 800, height: 600, box: BOX, light: [9, 9, 9], dark: [9, 9, 9] });
  expect(placeBoard(blank, { x: 20, y: 30, size: 300 })).toMatchObject({ x: 20, y: 30, size: 300 });
});

test('ignores a board that is not the one drawn around', () => {
  const picture = drawBoard({ width: 800, height: 600, box: BOX });
  const drawn = { x: 400, y: 280, size: 300 };
  expect(placeBoard(picture, drawn)).toMatchObject(drawn);
});

import { describe, expect, test } from 'vitest';
import { beginDrag, dragTo } from '../../src/lib/cropGeometry.js';

const IMAGE = { width: 400, height: 300 };
const BOX = { x: 100, y: 100, size: 100 };
const drag = (box, from, to) => dragTo(beginDrag(box, from, 10), to, IMAGE);

describe('drawing a new square', () => {
  test.each([
    ['down and right', { x: 50, y: 40 }, { x: 150, y: 100 }, { x: 50, y: 40, size: 100 }],
    ['up and left', { x: 200, y: 200 }, { x: 150, y: 80 }, { x: 80, y: 80, size: 120 }],
    ['past the right edge', { x: 350, y: 10 }, { x: 400, y: 200 }, { x: 350, y: 10, size: 50 }],
    ['past the top edge', { x: 200, y: 30 }, { x: 60, y: 0 }, { x: 170, y: 0, size: 30 }],
  ])('%s', (_, from, to, expected) => {
    expect(drag(null, from, to)).toEqual(expected);
  });

  test('replaces a square when the drag starts outside it', () => {
    expect(drag(BOX, { x: 10, y: 10 }, { x: 60, y: 60 })).toEqual({ x: 10, y: 10, size: 50 });
  });
});

test('dragging the inside moves the square and stops at the edges', () => {
  expect(drag(BOX, { x: 150, y: 150 }, { x: 170, y: 140 })).toEqual({ x: 120, y: 90, size: 100 });
  expect(drag(BOX, { x: 150, y: 150 }, { x: 400, y: 0 })).toEqual({ x: 300, y: 0, size: 100 });
});

test('dragging a corner resizes and keeps the opposite corner', () => {
  expect(drag(BOX, { x: 197, y: 203 }, { x: 250, y: 220 })).toEqual({ x: 100, y: 100, size: 150 });
  expect(drag(BOX, { x: 100, y: 100 }, { x: 60, y: 90 })).toEqual({ x: 60, y: 60, size: 140 });
});

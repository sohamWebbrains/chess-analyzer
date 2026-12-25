import { expect, test } from 'vitest';
import { moveCursor } from '../../src/lib/gridKeys.js';

test.each([
  ['ArrowRight', 0, 1], ['ArrowDown', 0, 8], ['ArrowLeft', 9, 8], ['ArrowUp', 9, 1],
  ['Home', 13, 8], ['End', 13, 15], ['PageUp', 13, 5], ['PageDown', 13, 61],
])('%s moves from %i to %i', (key, from, to) => expect(moveCursor(from, key)).toBe(to));

test('stops at the edges', () => {
  expect(moveCursor(7, 'ArrowRight')).toBe(7);
  expect(moveCursor(56, 'ArrowDown')).toBe(56);
  expect(moveCursor(8, 'ArrowLeft')).toBe(8);
  expect(moveCursor(3, 'ArrowUp')).toBe(3);
});

test('leaves other keys alone', () => {
  for (const key of ['Enter', 'k', 'toString']) expect(moveCursor(0, key)).toBeNull();
});

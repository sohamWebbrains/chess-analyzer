import { expect, test } from 'vitest';
import { squareIndex, squareName } from '../../src/lib/squares.js';

test.each([['a8', 0, 63], ['h8', 7, 56], ['e4', 36, 27], ['h1', 63, 0]])('%s is found from both sides', (name, fromWhite, fromBlack) => {
  expect(squareIndex(name, 'w')).toBe(fromWhite);
  expect(squareIndex(name, 'b')).toBe(fromBlack);
  expect(squareName(fromWhite, 'w')).toBe(name);
  expect(squareName(fromBlack, 'b')).toBe(name);
});

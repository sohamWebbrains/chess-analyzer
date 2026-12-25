import { expect, test } from 'vitest';
import { arrowsFor } from '../../src/components/arrows.js';
import { whiteShare } from '../../src/lib/winChance.js';

test('the evaluation bar is even at zero, full at mate and the same for both sides', () => {
  expect(whiteShare({ cp: 0, mate: null })).toBe(0.5);
  expect(whiteShare({ cp: null, mate: 4 })).toBe(1);
  expect(whiteShare({ cp: null, mate: -1 })).toBe(0);
  expect(whiteShare({ cp: 300, mate: null })).toBeGreaterThan(0.7);
  expect(whiteShare({ cp: 300, mate: null }) + whiteShare({ cp: -300, mate: null })).toBeCloseTo(1);
});

test('draws the best move last, so it lies on top', () => {
  const arrows = arrowsFor([{ moves: ['e2e4', 'e7e5'] }, { moves: ['d2d4'] }, { moves: ['g1f3'] }]);
  expect(arrows.map(({ startSquare, endSquare }) => startSquare + endSquare)).toEqual(['g1f3', 'd2d4', 'e2e4']);
  expect(new Set(arrows.map(({ color }) => color)).size).toBe(3);
});

test('draws one arrow for two promotions on the same square, in the colour of the better one', () => {
  const [best] = arrowsFor([{ moves: ['e7e8q'] }]);
  expect(arrowsFor([{ moves: ['e7e8q'] }, { moves: ['e7e8r'] }])).toEqual([best]);
});

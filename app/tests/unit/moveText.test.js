import { expect, test } from 'vitest';
import { moveName, moveSquares, scoreText } from '../../src/lib/moveText.js';

test.each([
  [{ cp: 35, mate: null }, '+0.35'],
  [{ cp: -120, mate: null }, '-1.20'],
  [{ cp: 0, mate: null }, '0.00'],
  [{ cp: null, mate: 3 }, 'White mates in 3'],
  [{ cp: null, mate: -1 }, 'Black mates in 1'],
])('scores %o as %s', (line, text) => expect(scoreText(line)).toBe(text));

test('names moves the usual way, promotions included', () => {
  expect(moveSquares('e7e8n')).toEqual({ from: 'e7', to: 'e8', promotion: 'n' });
  expect(moveName('7k/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7e8q')).toBe('e8=Q+');
  expect(moveName('4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1', 'd5e6')).toBe('dxe6');
});

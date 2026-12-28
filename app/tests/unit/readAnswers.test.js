import { expect, test } from 'vitest';
import { parseLabels } from '../../scripts/readAnswers.mjs';

const KINGS = '4k3/8/8/8/8/8/8/3K4';

test('reads a list of labelled screenshots, turned as they appear in the picture', () => {
  const [white, black] = parseLabels(`\uFEFFfile,fen,bottom,style\r\na.png,${KINGS} b - - 0 1,w,neo\r\n\r\nb.png, ${KINGS} ,b,\r\n`);
  expect(white).toMatchObject({ file: 'a.png', style: 'neo', bottom: 'w', turn: 'b' });
  expect(white.pieces.indexOf('k')).toBe(4);
  expect(black).toMatchObject({ file: 'b.png', style: 'unknown', bottom: 'b', turn: null });
  expect(black.pieces.indexOf('K')).toBe(4);
});

test('puts White at the bottom when the list does not say', () => {
  expect(parseLabels(`file,fen\na.png,${KINGS}`)[0]).toMatchObject({ bottom: 'w' });
});

test('refuses a wrong FEN', () => {
  expect(() => parseLabels('file,fen\na.png,4k3/8/8')).toThrow('8 rows');
});

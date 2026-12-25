import { expect, test } from 'vitest';
import { lineSteps } from '../../src/lib/lineSteps.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const labels = (steps) => steps.map(({ label }) => label);

test('numbers a line that White starts', () => {
  const steps = lineSteps(START, ['e2e4', 'e7e5', 'g1f3']);
  expect(labels(steps)).toEqual(['1. e4', 'e5', '2. Nf3']);
  expect(steps[1]).toMatchObject({ from: 'e7', to: 'e5', fen: expect.stringMatching(/^rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3\/8\/PPPP1PPP\/RNBQKBNR w/) });
});

test('numbers a line that Black starts', () => {
  expect(labels(lineSteps(START.replace(' w ', ' b '), ['e7e5', 'e2e4', 'b8c6']))).toEqual(['1… e5', '2. e4', 'Nc6']);
});

test('keeps long lines short', () => {
  const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  expect(lineSteps(START, [...shuffle, ...shuffle, ...shuffle, ...shuffle])).toHaveLength(12);
});

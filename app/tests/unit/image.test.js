import { expect, test } from 'vitest';
import { decodeImage, fitWithin } from '../../src/lib/image.js';

test('keeps ordinary screenshots at full size', () => {
  expect(fitWithin(1920, 1080)).toEqual({ scale: 1, width: 1920, height: 1080 });
});

test('shrinks very large images and keeps their shape', () => {
  const { scale, width, height } = fitWithin(8000, 4000);

  expect(width * height).toBeLessThanOrEqual(4_010_000);
  expect(width / height).toBeCloseTo(2, 2);
  expect(width).toBeCloseTo(8000 * scale, 0);
});

test('explains an empty file', async () => {
  await expect(decodeImage(new Blob([]))).rejects.toThrow('That file is empty');
});

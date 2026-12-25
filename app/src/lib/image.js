import { ReadingProblem } from './readingProblem.js';

const MAX_PIXELS = 4_000_000;
const EMPTY = 'That file is empty. Choose another screenshot.';
const NOT_AN_IMAGE = 'That file is not an image this app can open. Use a PNG, JPG or WebP screenshot.';

export function fitWithin(width, height, maxPixels = MAX_PIXELS) {
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  return { scale, width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function decodeImage(file) {
  if (!file.size) throw new ReadingProblem(EMPTY);
  const bitmap = await createImageBitmap(file).catch(() => { throw new ReadingProblem(NOT_AN_IMAGE); });
  const original = { width: bitmap.width, height: bitmap.height };
  const { scale, width, height } = fitWithin(original.width, original.height);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { canvas, original, scale, pixels: context.getImageData(0, 0, width, height) };
}

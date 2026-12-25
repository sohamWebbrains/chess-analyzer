import { alignBoard } from './alignBoard.js';
import { shrink, toGrey } from './greyImage.js';

export const MIN_SCORE = 12;
export const SMALLEST_IMAGE = 80;

const FINE_SIDE = 360;
const SMALLEST_BOARD = 0.3;
const MAX_CONTRAST = 40;
const CANDIDATES = 8;
const TIE = 2;
const MOVE = 0.05;
const RESIZE = 0.012;
const PROBES = [[1, 1], [7, 7], [1, 7], [7, 1], [4, 4]];
const NOT_FOUND = { x: 0, y: 0, size: 0, score: -MAX_CONTRAST };

function cornerContrast({ values, width }, x, y, reach, startsLight) {
  const left = Math.floor(x - reach);
  const right = Math.floor(x + reach);
  const above = Math.floor(y - reach) * width;
  const below = Math.floor(y + reach) * width;
  const aboveLeft = values[above + left];
  const belowRight = values[below + right];
  const aboveRight = values[above + right];
  const belowLeft = values[below + left];
  const contrast = startsLight
    ? Math.min(aboveLeft, belowRight) - Math.max(aboveRight, belowLeft)
    : Math.min(aboveRight, belowLeft) - Math.max(aboveLeft, belowRight);
  return Math.max(-MAX_CONTRAST, Math.min(MAX_CONTRAST, contrast));
}

function scoreBoard(image, x, y, square) {
  const slack = 0.15 * square;
  if (x < -slack || y < -slack || x + 8 * square > image.width + slack || y + 8 * square > image.height + slack) return -MAX_CONTRAST;
  const reach = Math.max(1, square * 0.13);
  const contrastAt = (column, row) => cornerContrast(image, x + column * square, y + row * square, reach, (column + row) % 2 === 0);
  let hits = 0;
  for (const [column, row] of PROBES) if (contrastAt(column, row) > 3) hits++;
  if (hits < 3) return -MAX_CONTRAST;
  let total = 0;
  for (let row = 1; row < 8; row++) for (let column = 1; column < 8; column++) total += contrastAt(column, row);
  return total / 49;
}

function scan(image) {
  const { width, height } = image;
  const largest = Math.min(width, height) / 8;
  const found = [];
  for (let square = largest; square >= largest * SMALLEST_BOARD; square /= 1.03) {
    const step = Math.max(1, square * 0.08);
    for (let y = 0; y <= height - 8 * square + 0.5; y += step) {
      for (let x = 0; x <= width - 8 * square + 0.5; x += step) {
        const score = scoreBoard(image, x, y, square);
        if (score > 0) found.push({ x, y, square, score });
      }
    }
  }
  return found.sort((a, b) => b.score - a.score);
}

const isSameBoard = (a, b) => Math.abs(a.square - b.square) < 0.08 * b.square
  && Math.abs(a.x - b.x) < 0.5 * b.square && Math.abs(a.y - b.y) < 0.5 * b.square;

function pickDistinct(found) {
  const picked = [];
  for (const candidate of found) {
    if (picked.length === CANDIDATES) break;
    if (!picked.some((other) => isSameBoard(candidate, other))) picked.push(candidate);
  }
  return picked;
}

function average(placements, key) {
  return placements.reduce((sum, placement) => sum + placement[key], 0) / placements.length;
}

function improve(image, start) {
  const tried = [];
  for (let size = -3; size <= 3; size++) {
    const square = start.square * (1 + size * RESIZE);
    for (let row = -3; row <= 3; row++) {
      for (let column = -3; column <= 3; column++) {
        const centreX = start.x + 4 * start.square + column * MOVE * start.square;
        const centreY = start.y + 4 * start.square + row * MOVE * start.square;
        const score = scoreBoard(image, centreX - 4 * square, centreY - 4 * square, square);
        tried.push({ centreX, centreY, square, score });
      }
    }
  }
  const score = tried.reduce((best, placement) => Math.max(best, placement.score), -MAX_CONTRAST);
  const tied = tried.filter((placement) => placement.score >= score - TIE);
  const square = average(tied, 'square');
  return { x: average(tied, 'centreX') - 4 * square, y: average(tied, 'centreY') - 4 * square, square, score };
}

export function findBoard(pixels) {
  const side = Math.min(pixels.width, pixels.height);
  if (side < SMALLEST_IMAGE) return NOT_FOUND;
  const factor = Math.max(1, side / FINE_SIDE);
  const full = toGrey(pixels);
  const fine = shrink(full, factor);
  const candidates = pickDistinct(scan(shrink(fine, 2)))
    .map(({ x, y, square }) => ({ x: x * 2, y: y * 2, square: square * 2 }))
    .map((rough) => improve(fine, rough));
  if (!candidates.length) return NOT_FOUND;

  const { x, y, square, score } = candidates.reduce((best, candidate) => (candidate.score > best.score ? candidate : best));
  const aligned = alignBoard(full, { x: x * factor, y: y * factor, square: square * factor });
  return { x: aligned.x, y: aligned.y, size: aligned.square * 8, score };
}

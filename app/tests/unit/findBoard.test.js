import { describe, expect, test } from 'vitest';
import { findBoard, MIN_SCORE } from '../../src/lib/findBoard.js';
import { drawBoard } from '../fixtures/drawBoard.js';

describe('findBoard', () => {
  test.each([
    ['a desktop page', { width: 1280, height: 720, box: { x: 301, y: 57, size: 600 } }],
    ['a phone page', { width: 540, height: 1170, box: { x: 0, y: 300, size: 540 } }],
    ['a board that fills the picture', { width: 480, height: 480, box: { x: 0, y: 0, size: 480 } }],
    ['a small board on a light page', { width: 1000, height: 800, box: { x: 610, y: 420, size: 280 }, page: [250, 250, 250] }],
    ['a pale board', { width: 800, height: 600, box: { x: 120, y: 60, size: 480 }, light: [236, 236, 236], dark: [200, 200, 200] }],
  ])('finds %s within 1.5 pixels', (_, scene) => {
    const found = findBoard(drawBoard(scene));

    expect(found.score).toBeGreaterThanOrEqual(MIN_SCORE);
    expect(Math.abs(found.x - scene.box.x)).toBeLessThan(1.5);
    expect(Math.abs(found.y - scene.box.y)).toBeLessThan(1.5);
    expect(Math.abs(found.size - scene.box.size)).toBeLessThan(1.5);
  });

  test.each([
    ['a plain page', { width: 640, height: 480, box: { x: 0, y: 0, size: 0 } }],
    ['one flat colour where a board could be', { width: 640, height: 480, box: { x: 80, y: 40, size: 400 }, light: [90, 90, 90], dark: [90, 90, 90] }],
    ['a picture too small to read', { width: 40, height: 40, box: { x: 0, y: 0, size: 40 } }],
  ])('reports no board for %s', (_, scene) => {
    expect(findBoard(drawBoard(scene)).score).toBeLessThan(MIN_SCORE);
  });
});

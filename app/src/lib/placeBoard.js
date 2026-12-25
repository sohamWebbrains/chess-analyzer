import { findBoard } from './findBoard.js';

const MARGIN = 0.1;
const MIN_LOCAL_SCORE = 4;
const MAX_RESIZE = 0.25;
const MAX_SHIFT = 0.125;

function areaAround({ x, y, size }, { width, height }) {
  const left = Math.max(0, Math.floor(x - MARGIN * size));
  const top = Math.max(0, Math.floor(y - MARGIN * size));
  return {
    left,
    top,
    width: Math.min(width, Math.ceil(x + (1 + MARGIN) * size)) - left,
    height: Math.min(height, Math.ceil(y + (1 + MARGIN) * size)) - top,
  };
}

function cut({ data, width }, area) {
  const part = new Uint8ClampedArray(area.width * area.height * 4);
  for (let row = 0; row < area.height; row++) {
    const start = ((area.top + row) * width + area.left) * 4;
    part.set(data.subarray(start, start + area.width * 4), row * area.width * 4);
  }
  return { data: part, width: area.width, height: area.height };
}

function isClose(board, drawn) {
  const shift = (axis) => Math.abs(board[axis] + board.size / 2 - drawn[axis] - drawn.size / 2);
  return Math.abs(board.size - drawn.size) <= MAX_RESIZE * drawn.size
    && Math.max(shift('x'), shift('y')) <= MAX_SHIFT * drawn.size;
}

export function placeBoard(pixels, drawn) {
  const area = areaAround(drawn, pixels);
  const found = findBoard(cut(pixels, area));
  const board = { ...found, x: found.x + area.left, y: found.y + area.top };
  return found.score >= MIN_LOCAL_SCORE && isClose(board, drawn) ? board : { ...drawn, score: found.score };
}

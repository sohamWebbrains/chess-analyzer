import { Chess } from 'chess.js';
import { toFen } from './position.js';

const MIN_CHANGE = 18;
const CLEAR_CHANGE = 5;
const BRIGHTNESS_SHARE = 0.35;
const CORNERS = [[0.09, 0.09], [0.91, 0.09], [0.09, 0.91], [0.91, 0.91]];

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const medianColour = (colours) => [0, 1, 2].map((channel) => median(colours.map((colour) => colour[channel])));
const distance = (a, b) => {
  const change = a.map((value, channel) => value - b[channel]);
  const ignored = (1 - BRIGHTNESS_SHARE) * (change[0] + change[1] + change[2]) / 3;
  return Math.hypot(...change.map((value) => value - ignored));
};
const blend = (a, b) => a.map((value, channel) => (value + b[channel]) / 2);
const isDark = (square) => (square % 8 + Math.floor(square / 8)) % 2 === 1;
const sideOf = (piece) => (piece < 'a' ? 'w' : 'b');

function patchColour({ data, width }, centreX, centreY, radius) {
  const total = [0, 0, 0];
  let count = 0;
  for (let y = Math.round(centreY - radius); y <= centreY + radius; y++) {
    for (let x = Math.round(centreX - radius); x <= centreX + radius; x++) {
      for (let channel = 0; channel < 3; channel++) total[channel] += data[(y * width + x) * 4 + channel];
      count++;
    }
  }
  return total.map((sum) => sum / count);
}

function closestPair(colours) {
  const pairs = colours.flatMap((first, index) => colours.slice(index + 1).map((second) => ({ first, second, gap: distance(first, second) })));
  const { first, second } = pairs.reduce((best, pair) => (pair.gap < best.gap ? pair : best));
  return blend(first, second);
}

export function findHighlights(board) {
  const side = board.width / 8;
  const colours = Array.from({ length: 64 }, (_, square) => closestPair(CORNERS.map(([right, down]) =>
    patchColour(board, (square % 8 + right) * side, (Math.floor(square / 8) + down) * side, side * 0.03))));
  return [false, true].flatMap((dark) => {
    const squares = [...colours.keys()].filter((square) => isDark(square) === dark);
    const usual = medianColour(squares.map((square) => colours[square]));
    const changes = squares.map((square) => distance(colours[square], usual));
    const limit = Math.max(MIN_CHANGE, CLEAR_CHANGE * median(changes));
    return squares.filter((_, index) => changes[index] > limit);
  }).sort((a, b) => a - b);
}

function sideInCheck(pieces, bottom) {
  const game = new Chess(toFen(pieces, { bottom, turn: 'w' }), { skipValidation: true });
  const isChecked = (side) => game.findPiece({ type: 'k', color: side }).some((king) => game.isAttacked(king, side === 'w' ? 'b' : 'w'));
  const checked = ['w', 'b'].filter(isChecked);
  return checked.length === 1 ? checked[0] : null;
}

function sideAfterMove(pieces, highlights) {
  if (highlights.length !== 2) return null;
  const moved = highlights.map((square) => pieces[square]).filter((piece) => piece !== '.');
  if (moved.length !== 1) return null;
  return sideOf(moved[0]) === 'w' ? 'b' : 'w';
}

export function sideToMove(pieces, bottom, highlights) {
  const checked = sideInCheck(pieces, bottom);
  const next = sideAfterMove(pieces, highlights);
  if (checked && next && checked !== next) return null;
  return checked ?? next;
}

import { Chess } from 'chess.js';

export function scoreText({ cp, mate }) {
  if (mate !== null) return `${mate > 0 ? 'White' : 'Black'} mates in ${Math.abs(mate)}`;
  return `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(2)}`;
}

export function moveSquares(move) {
  return { from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] };
}

export function moveName(fen, move) {
  return new Chess(fen).move(moveSquares(move)).san;
}

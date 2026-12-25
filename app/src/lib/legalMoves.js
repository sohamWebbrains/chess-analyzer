import { Chess } from 'chess.js';

const movesFrom = (fen, square) => new Chess(fen).moves({ square, verbose: true });

export function targetsFrom(fen, square) {
  return [...new Set(movesFrom(fen, square).map(({ to }) => to))];
}

export function isPromotion(fen, from, to) {
  return movesFrom(fen, from).some((move) => move.to === to && move.promotion);
}

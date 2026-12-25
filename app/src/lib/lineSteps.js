import { Chess } from 'chess.js';
import { moveSquares } from './moveText.js';

const LONGEST = 12;

function numberFor(game, index) {
  if (game.turn() === 'w') return `${game.moveNumber()}. `;
  return index === 0 ? `${game.moveNumber()}… ` : '';
}

export function lineSteps(fen, moves) {
  const game = new Chess(fen);
  return moves.slice(0, LONGEST).map((move, index) => {
    const number = numberFor(game, index);
    const { san, from, to } = game.move(moveSquares(move));
    return { label: `${number}${san}`, from, to, fen: game.fen() };
  });
}

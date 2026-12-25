import { moveSquares } from '../lib/moveText.js';

const COLOURS = ['#137333', '#5b93cf', '#a9c1da'];

export function arrowsFor(lines) {
  const arrows = lines.map(({ moves: [move] }, index) => {
    const { from, to } = moveSquares(move);
    return { startSquare: from, endSquare: to, color: COLOURS[index] };
  });
  const isFirst = (arrow, index) => arrows.findIndex(({ startSquare, endSquare }) =>
    startSquare === arrow.startSquare && endSquare === arrow.endSquare) === index;
  return arrows.filter(isFirst).reverse();
}

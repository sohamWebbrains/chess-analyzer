const KINDS = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

export const EMPTY_SQUARE = '.';

export function pieceName(piece) {
  if (piece === EMPTY_SQUARE) return 'Empty square';
  return `${piece < 'a' ? 'White' : 'Black'} ${KINDS[piece.toLowerCase()]}`;
}

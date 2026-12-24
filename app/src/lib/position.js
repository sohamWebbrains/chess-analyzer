import { Chess, validateFen } from 'chess.js';

// pieces: 64 letters as seen in the image, top-left first. bottom: 'w' or 'b'. turn: 'w' or 'b'.
export function toFen(pieces, { bottom, turn, castling = '' }) {
  const p = bottom === 'w' ? pieces : [...pieces].reverse();
  const rows = Array.from({ length: 8 }, (_, r) => p.slice(r * 8, r * 8 + 8).join('').replace(/\.+/g, (e) => e.length));
  return `${rows.join('/')} ${turn} ${castling || '-'} - 0 1`;
}

// Castling is only possible if king and rook still stand on their home squares.
export function possibleCastling(pieces, bottom) {
  const p = bottom === 'w' ? pieces : [...pieces].reverse();
  return [['K', 60, 63], ['Q', 60, 56], ['k', 4, 7], ['q', 4, 0]]
    .filter(([f, k, r]) => p[k] === (f < 'a' ? 'K' : 'k') && p[r] === (f < 'a' ? 'R' : 'r')).map(([f]) => f).join('');
}

// Returns null when the engine can safely run, otherwise a message for the user.
export function problem(fen) {
  const v = validateFen(fen);
  if (!v.ok) return v.error.replace('Invalid FEN: ', '');
  const g = new Chess(fen), turn = g.turn(), other = turn === 'w' ? 'b' : 'w';
  const king = g.findPiece({ type: 'k', color: other })[0];
  if (g.isAttacked(king, turn)) return 'The side that just moved is in check. Is it the other side to move?';   // validateFen misses this
  const count = (c) => fen.split(' ')[0].split(c).length - 1;
  if (count('P') > 8 || count('p') > 8) return 'A side has more than 8 pawns';
  if (g.isCheckmate()) return 'Already checkmate';
  if (g.isStalemate()) return 'Already stalemate';
  return null;
}

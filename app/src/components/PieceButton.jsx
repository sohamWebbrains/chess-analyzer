import { defaultPieces } from 'react-chessboard';
import { EMPTY_SQUARE, pieceName } from '../lib/pieceNames.js';

function drawPiece(piece) {
  if (piece === EMPTY_SQUARE) return <span className="empty-piece">Empty</span>;
  return defaultPieces[`${piece < 'a' ? 'w' : 'b'}${piece.toUpperCase()}`]();
}

export default function PieceButton({ piece, isPressed, onPick }) {
  return (
    <button type="button" aria-label={pieceName(piece)} aria-pressed={isPressed} onClick={() => onPick(piece)}>
      {drawPiece(piece)}
    </button>
  );
}

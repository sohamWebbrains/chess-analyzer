import { defaultPieces } from 'react-chessboard';
import { EMPTY_SQUARE, pieceName } from '../lib/pieceNames.js';

const ROWS = ['KQRBNP', 'kqrbnp'];

const drawPiece = (piece) => defaultPieces[`${piece < 'a' ? 'w' : 'b'}${piece.toUpperCase()}`]();

export default function PiecePalette({ active, onPick }) {
  const pieceButton = (piece, content) => (
    <button key={piece} type="button" aria-label={pieceName(piece)} aria-pressed={piece === active} onClick={() => onPick(piece)}>
      {content}
    </button>
  );
  return (
    <div className="palette" role="group" aria-label="Pieces">
      {[...ROWS[0]].map((piece) => pieceButton(piece, drawPiece(piece)))}
      {pieceButton(EMPTY_SQUARE, <span className="empty-piece">Empty</span>)}
      {[...ROWS[1]].map((piece) => pieceButton(piece, drawPiece(piece)))}
    </div>
  );
}

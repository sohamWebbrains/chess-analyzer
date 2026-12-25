import { useState } from 'react';
import { fenOf, unsureSquares } from '../lib/boardPosition.js';
import { EMPTY_SQUARE, pieceName } from '../lib/pieceNames.js';
import { squareIndex, squareName } from '../lib/squares.js';
import Board from './Board.jsx';
import { CHOSEN, markSquares, UNSURE } from './marks.js';
import PiecePalette from './PiecePalette.jsx';

const PIECE_KEYS = 'KQRBNPkqrbnp';
const EMPTY_KEYS = ['Delete', 'Backspace'];

function hint(brush, target, unsure) {
  if (target) return `Now pick the right piece for ${target}.`;
  if (brush === EMPTY_SQUARE) return 'Tap the squares to empty. Pick Empty again to stop.';
  if (brush) return `Tap the squares for the ${pieceName(brush)}. Pick it again to stop.`;
  const howTo = 'To fix a square, tap it and pick the right piece.';
  if (!unsure) return howTo;
  return `${unsure === 1 ? 'The orange square is' : `The ${unsure} orange squares are`} unsure. ${howTo}`;
}

export default function BoardEditor({ position, line, arrows, revealFor, canUndo, onPlace, onUndo, onClear, children }) {
  const [brush, setBrush] = useState(null);
  const [target, setTarget] = useState(null);
  const { bottom } = position;
  const unsure = unsureSquares(position).map((square) => squareName(square, bottom));

  const pickPiece = (piece) => {
    if (target) onPlace(squareIndex(target, bottom), piece);
    else setBrush(piece === brush ? null : piece);
    setTarget(null);
  };

  const tapSquare = ({ square }) => {
    if (brush) onPlace(squareIndex(square, bottom), brush);
    else setTarget(square === target ? null : square);
  };

  const pressKey = (key, square) => {
    if (key === 'Escape') {
      setBrush(null);
      setTarget(null);
      return true;
    }
    const piece = EMPTY_KEYS.includes(key) ? EMPTY_SQUARE : key;
    if (piece !== EMPTY_SQUARE && !(key.length === 1 && PIECE_KEYS.includes(key))) return false;
    onPlace(squareIndex(square, bottom), piece);
    setTarget(null);
    return true;
  };

  const leaveSquare = (act) => () => {
    setTarget(null);
    act();
  };

  return (
    <>
      <Board
        fen={fenOf(position)}
        bottom={bottom}
        line={line}
        arrows={arrows}
        marks={{ ...markSquares(unsure, UNSURE), ...(target && { [target]: CHOSEN }) }}
        revealFor={revealFor}
        onTap={tapSquare}
        onKey={pressKey}
      />
      {children}
      <p className="hint" aria-live="polite">{hint(brush, target, unsure.length)}</p>
      <PiecePalette active={brush} onPick={pickPiece} />
      <div className="actions">
        <button type="button" disabled={!canUndo} onClick={leaveSquare(onUndo)}>Undo</button>
        <button type="button" onClick={leaveSquare(onClear)}>Clear board</button>
      </div>
    </>
  );
}

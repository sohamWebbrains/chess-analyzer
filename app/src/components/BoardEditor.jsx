import { useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { fenOf, unsureSquares } from '../lib/boardPosition.js';
import { EMPTY_SQUARE, pieceName } from '../lib/pieceNames.js';
import { squareIndex, squareName } from '../lib/squares.js';
import PiecePalette from './PiecePalette.jsx';

const UNSURE = { boxShadow: 'inset 0 0 0 4px #e08a00' };
const TARGET = { boxShadow: 'inset 0 0 0 4px #1a5fb4' };

function hint(brush, target, unsure) {
  if (target) return `Now pick the right piece for ${target}.`;
  if (brush === EMPTY_SQUARE) return 'Tap the squares to empty. Pick Empty again to stop.';
  if (brush) return `Tap the squares for the ${pieceName(brush)}. Pick it again to stop.`;
  const howTo = 'To fix a square, tap it and pick the right piece.';
  if (!unsure) return howTo;
  return `${unsure === 1 ? 'The orange square is' : `The ${unsure} orange squares are`} unsure. ${howTo}`;
}

export default function BoardEditor({ position, arrows, canUndo, onPlace, onUndo, onClear }) {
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

  const leaveSquare = (act) => () => {
    setTarget(null);
    act();
  };

  const squareStyles = Object.fromEntries(unsure.map((square) => [square, UNSURE]));
  if (target) squareStyles[target] = TARGET;

  return (
    <section className="editor" aria-label="Board">
      <Chessboard
        options={{
          position: fenOf(position),
          boardOrientation: bottom === 'w' ? 'white' : 'black',
          allowDragging: false,
          allowDrawingArrows: false,
          showAnimations: false,
          squareStyles,
          arrows,
          onSquareClick: tapSquare,
        }}
      />
      <p className="hint">{hint(brush, target, unsure.length)}</p>
      <PiecePalette active={brush} onPick={pickPiece} />
      <div className="actions">
        <button type="button" disabled={!canUndo} onClick={leaveSquare(onUndo)}>Undo</button>
        <button type="button" onClick={leaveSquare(onClear)}>Clear board</button>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { fenOf, unsureSquares } from '../lib/boardPosition.js';
import { EMPTY_SQUARE, pieceName } from '../lib/pieceNames.js';
import { squareIndex, squareName } from '../lib/squares.js';
import Board from './Board.jsx';
import PiecePalette from './PiecePalette.jsx';
import { CHOSEN, styleSquares, UNSURE } from './squareStyles.js';

function hint(brush, target, unsure) {
  if (target) return `Now pick the right piece for ${target}.`;
  if (brush === EMPTY_SQUARE) return 'Tap the squares to empty. Pick Empty again to stop.';
  if (brush) return `Tap the squares for the ${pieceName(brush)}. Pick it again to stop.`;
  const howTo = 'To fix a square, tap it and pick the right piece.';
  if (!unsure) return howTo;
  return `${unsure === 1 ? 'The orange square is' : `The ${unsure} orange squares are`} unsure. ${howTo}`;
}

export default function BoardEditor({ position, line, arrows, canUndo, onPlace, onUndo, onClear, children }) {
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

  return (
    <>
      <Board
        fen={fenOf(position)}
        bottom={bottom}
        line={line}
        arrows={arrows}
        squareStyles={{ ...styleSquares(unsure, UNSURE), ...(target && { [target]: CHOSEN }) }}
        onSquareClick={tapSquare}
      />
      {children}
      <p className="hint">{hint(brush, target, unsure.length)}</p>
      <PiecePalette active={brush} onPick={pickPiece} />
      <div className="actions">
        <button type="button" disabled={!canUndo} onClick={leaveSquare(onUndo)}>Undo</button>
        <button type="button" onClick={leaveSquare(onClear)}>Clear board</button>
      </div>
    </>
  );
}

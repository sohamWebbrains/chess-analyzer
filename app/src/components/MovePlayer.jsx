import { useState } from 'react';
import { fenOf, issueOf } from '../lib/boardPosition.js';
import { isPromotion, targetsFrom } from '../lib/legalMoves.js';
import Board from './Board.jsx';
import { CHOSEN, markSquares, REACHABLE } from './marks.js';
import PromotionPicker from './PromotionPicker.jsx';
import { useReleasedSquare } from './useReleasedSquare.js';

function hint({ turn }, canPlay, from, promotion) {
  if (!turn) return 'Choose who is to move, then play.';
  if (!canPlay) return 'No move can be played in this position.';
  if (promotion) return 'Pick the piece the pawn becomes.';
  if (from) return `Now tap where the piece on ${from} goes.`;
  return `${turn === 'w' ? 'White' : 'Black'} to move. Tap a piece, or drag it.`;
}

export default function MovePlayer({ position, line, arrows, revealFor, canUndo, onPlay, onUndo, children }) {
  const fen = fenOf(position);
  const [chosen, setChosen] = useState({ fen });
  const released = useReleasedSquare();
  const canPlay = Boolean(position.turn) && !issueOf(position);
  const { from, promotion } = canPlay && chosen.fen === fen ? chosen : {};
  const targets = from ? targetsFrom(fen, from) : [];

  const go = (start, end) => {
    if (isPromotion(fen, start, end)) {
      setChosen({ fen, from: start, promotion: end });
      return false;
    }
    onPlay(`${start}${end}`);
    return true;
  };

  const tapSquare = ({ square }) => {
    if (!canPlay) return;
    if (targets.includes(square)) go(from, square);
    else setChosen({ fen, from: square !== from && targetsFrom(fen, square).length ? square : undefined });
  };

  const pressKey = (key) => {
    if (key === 'Escape') setChosen({ fen });
    return key === 'Escape';
  };

  const dropPiece = ({ sourceSquare }) => {
    const end = released.current;
    return targetsFrom(fen, sourceSquare).includes(end) && go(sourceSquare, end);
  };

  return (
    <>
      <Board
        fen={fen}
        bottom={position.bottom}
        line={line}
        arrows={from ? [] : arrows}
        marks={{ ...markSquares(targets, REACHABLE), ...(from && { [from]: CHOSEN }) }}
        revealFor={revealFor}
        showAnimations
        allowDragging={canPlay}
        canDragPiece={({ piece }) => piece.pieceType[0] === position.turn}
        onTap={tapSquare}
        onKey={pressKey}
        onPieceDrop={dropPiece}
      />
      {children}
      <p className="hint" aria-live="polite">{hint(position, canPlay, from, promotion)}</p>
      {promotion && <PromotionPicker side={position.turn} onPick={(piece) => onPlay(`${from}${promotion}${piece}`)} />}
      <div className="actions">
        <button type="button" disabled={!canUndo} onClick={onUndo}>Undo</button>
      </div>
    </>
  );
}

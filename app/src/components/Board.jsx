import { useEffect, useRef } from 'react';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import { useNarrowScreen } from '../state/useNarrowScreen.js';
import EvalBar from './EvalBar.jsx';
import { stylesOf } from './marks.js';
import SquareGrid from './SquareGrid.jsx';
import { useUntabbable } from './useUntabbable.js';

const ARROWS = { ...defaultArrowOptions, arrowWidthDenominator: 6, opacity: 0.85 };

export default function Board({ fen, bottom, line, marks = {}, revealFor, allowDragging = false, onTap, onKey, ...options }) {
  const area = useRef(null);
  const picture = useRef(null);
  const block = useNarrowScreen() ? 'start' : 'nearest';
  useUntabbable(picture);

  useEffect(() => {
    if (revealFor) area.current.scrollIntoView({ block });
  }, [revealFor, block]);

  return (
    <div className={allowDragging ? 'board playable' : 'board'} ref={area}>
      <EvalBar line={line} bottom={bottom} />
      <div className="squares">
        <div aria-hidden="true" ref={picture}>
          <Chessboard
            options={{
              position: fen,
              boardOrientation: bottom === 'w' ? 'white' : 'black',
              allowDragging,
              allowDrawingArrows: false,
              showAnimations: false,
              arrowOptions: ARROWS,
              squareStyles: stylesOf(marks),
              onSquareClick: onTap,
              ...options,
            }}
          />
        </div>
        <SquareGrid fen={fen} bottom={bottom} marks={marks} onTap={onTap} onKey={onKey} />
      </div>
    </div>
  );
}

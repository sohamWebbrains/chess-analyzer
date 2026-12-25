import { useEffect, useRef } from 'react';
import { fenOf } from '../lib/boardPosition.js';
import { lineSteps } from '../lib/lineSteps.js';
import Board from './Board.jsx';
import { MOVED, styleSquares } from './squareStyles.js';

export default function LineViewer({ position, preview: { line, step }, onStep, onClose }) {
  const area = useRef(null);
  const start = fenOf(position);
  const steps = lineSteps(start, line.moves);
  const shown = steps[step - 1];

  useEffect(() => {
    area.current.scrollIntoView({ block: 'nearest' });
  }, [line, step]);

  return (
    <div className="line-viewer" ref={area}>
      <Board
        fen={shown?.fen ?? start}
        bottom={position.bottom}
        line={line}
        squareStyles={shown ? styleSquares([shown.from, shown.to], MOVED) : {}}
        showAnimations
      />
      <p className="hint">{shown ? `Suggested line, move ${step} of ${steps.length}: ${shown.label}` : 'Suggested line, before the first move.'}</p>
      <div className="actions">
        <button type="button" disabled={step === 0} onClick={() => onStep(step - 1)}>Previous</button>
        <button type="button" disabled={step === steps.length} onClick={() => onStep(step + 1)}>Next</button>
        <button type="button" onClick={onClose}>Back to your position</button>
      </div>
    </div>
  );
}

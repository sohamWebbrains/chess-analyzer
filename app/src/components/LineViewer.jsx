import { useEffect, useEffectEvent, useRef } from 'react';
import { fenOf } from '../lib/boardPosition.js';
import { lineSteps } from '../lib/lineSteps.js';
import Board from './Board.jsx';
import { markSquares, MOVED } from './marks.js';

const usesArrows = ({ target }) => Boolean(target.closest?.('input, .square-grid'));

export default function LineViewer({ position, preview: { line, step }, onStep, onClose, children }) {
  const area = useRef(null);
  const start = fenOf(position);
  const steps = lineSteps(start, line.moves);
  const shown = steps[step - 1];

  useEffect(() => {
    area.current.scrollIntoView({ block: 'nearest' });
  }, [line, step]);

  const press = useEffectEvent((event) => {
    if (event.key === 'Escape') onClose();
    if (usesArrows(event)) return;
    if (event.key === 'ArrowLeft' && step > 0) onStep(step - 1);
    if (event.key === 'ArrowRight' && step < steps.length) onStep(step + 1);
  });

  useEffect(() => {
    const onKeyDown = (event) => press(event);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <div className="line-viewer" ref={area}>
        <Board
          fen={shown?.fen ?? start}
          bottom={position.bottom}
          line={line}
          marks={shown ? markSquares([shown.from, shown.to], MOVED) : {}}
          showAnimations
        />
        <p className="hint" aria-live="polite">{shown ? `Suggested line, move ${step} of ${steps.length}: ${shown.label}` : 'Suggested line, before the first move.'}</p>
        <div className="actions">
          <button type="button" disabled={step === 0} onClick={() => onStep(step - 1)}>Previous</button>
          <button type="button" disabled={step === steps.length} onClick={() => onStep(step + 1)}>Next</button>
          <button type="button" onClick={onClose}>Close line</button>
        </div>
      </div>
      {children}
    </>
  );
}

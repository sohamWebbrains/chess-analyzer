import { useMemo } from 'react';
import { lineSteps } from '../lib/lineSteps.js';
import { scoreText } from '../lib/moveText.js';

function isOnBoard(preview, { moves }, step) {
  if (preview?.step !== step) return false;
  return preview.line.moves.slice(0, step).join() === moves.slice(0, step).join();
}

export default function SuggestedLines({ fen, lines, preview, onPreview }) {
  const shown = useMemo(() => lines.map((line) => ({ line, steps: lineSteps(fen, line.moves) })), [fen, lines]);
  return (
    <>
      <p className="hint">Depth {lines[0].depth}. Plus is better for White, minus for Black. Tap a move to see it on the board.</p>
      <ol className="lines" aria-label="Top moves">
        {shown.map(({ line, steps }) => (
          <li key={line.rank}>
            <strong className="score">{scoreText(line)}</strong>
            {steps.map(({ label }, index) => (
              <button key={index} type="button" aria-current={isOnBoard(preview, line, index + 1) ? 'step' : undefined} onClick={() => onPreview(line, index + 1)}>
                {label}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </>
  );
}

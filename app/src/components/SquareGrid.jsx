import { useRef, useState } from 'react';
import { moveCursor } from '../lib/gridKeys.js';
import { pieceName } from '../lib/pieceNames.js';
import { fromFen } from '../lib/position.js';
import { squareName } from '../lib/squares.js';

const isShortcut = ({ ctrlKey, metaKey, altKey }) => ctrlKey || metaKey || altKey;

export default function SquareGrid({ fen, bottom, marks, onTap, onKey }) {
  const [cursor, setCursor] = useState(0);
  const grid = useRef(null);
  const { pieces } = fromFen(fen, bottom);

  const press = (event) => {
    if (isShortcut(event)) return;
    const next = moveCursor(cursor, event.key);
    if (next !== null) {
      event.preventDefault();
      grid.current.children[next].focus();
    } else if (onKey?.(event.key, squareName(cursor, bottom))) {
      event.preventDefault();
    }
  };

  return (
    <div className="square-grid" role="group" aria-label="Squares. Use the arrow keys to move." ref={grid} onKeyDown={press}>
      {pieces.map((piece, index) => {
        const square = squareName(index, bottom);
        const label = [square, pieceName(piece), marks[square]?.note].filter(Boolean).join(', ');
        return (
          <button
            key={index}
            type="button"
            tabIndex={index === cursor ? 0 : -1}
            aria-label={label}
            onFocus={() => setCursor(index)}
            onClick={() => onTap?.({ square })}
          />
        );
      })}
    </div>
  );
}

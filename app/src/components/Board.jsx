import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import EvalBar from './EvalBar.jsx';

const ARROWS = { ...defaultArrowOptions, arrowWidthDenominator: 6, opacity: 0.85 };

export default function Board({ fen, bottom, line, ...options }) {
  return (
    <div className="board">
      <EvalBar line={line} bottom={bottom} />
      <Chessboard
        options={{
          position: fen,
          boardOrientation: bottom === 'w' ? 'white' : 'black',
          allowDragging: false,
          allowDrawingArrows: false,
          showAnimations: false,
          arrowOptions: ARROWS,
          ...options,
        }}
      />
    </div>
  );
}

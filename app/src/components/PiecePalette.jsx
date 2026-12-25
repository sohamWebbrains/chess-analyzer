import PieceButton from './PieceButton.jsx';

const PIECES = [...'KQRBNP.kqrbnp'];

export default function PiecePalette({ active, onPick }) {
  return (
    <div className="palette" role="group" aria-label="Pieces">
      {PIECES.map((piece) => <PieceButton key={piece} piece={piece} isPressed={piece === active} onPick={onPick} />)}
    </div>
  );
}

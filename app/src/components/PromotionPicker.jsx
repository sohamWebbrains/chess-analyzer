import PieceButton from './PieceButton.jsx';

const CHOICES = { w: [...'QRBN'], b: [...'qrbn'] };

export default function PromotionPicker({ side, onPick }) {
  return (
    <div className="palette" role="group" aria-label="Promote to">
      {CHOICES[side].map((piece) => <PieceButton key={piece} piece={piece} onPick={() => onPick(piece.toLowerCase())} />)}
    </div>
  );
}

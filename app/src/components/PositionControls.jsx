import { castlingChoices, enPassantChoices } from '../lib/boardPosition.js';
import Choice from './Choice.jsx';

const SIDES = [['w', 'White'], ['b', 'Black']];
const CASTLING_NAMES = { K: 'White O-O', Q: 'White O-O-O', k: 'Black O-O', q: 'Black O-O-O' };

function pawnMove([file, row]) {
  return row === '6' ? `Yes, ${file}7 to ${file}5` : `Yes, ${file}2 to ${file}4`;
}

export default function PositionControls({ position, onChange }) {
  const castling = castlingChoices(position);
  const enPassant = enPassantChoices(position);
  return (
    <div className="controls">
      <Choice label="To move" name="turn" value={position.turn} options={SIDES} onChoose={(turn) => onChange({ type: 'turnChosen', turn })} />
      <Choice label="At the bottom" name="bottom" value={position.bottom} options={SIDES} onChoose={(bottom) => onChange({ type: 'bottomChosen', bottom })} />
      {castling.length > 0 && (
        <fieldset className="castling">
          <legend>Can still castle</legend>
          {castling.map((right) => (
            <label key={right}>
              <input type="checkbox" checked={position.castling.includes(right)} onChange={() => onChange({ type: 'castlingToggled', right })} />
              {CASTLING_NAMES[right]}
            </label>
          ))}
        </fieldset>
      )}
      {enPassant.length > 0 && (
        <Choice
          label="Did a pawn just move two squares? (en passant)"
          name="en-passant"
          value={position.enPassant}
          options={[['', 'No'], ...enPassant.map((square) => [square, pawnMove(square)])]}
          onChoose={(square) => onChange({ type: 'enPassantChosen', square })}
        />
      )}
    </div>
  );
}

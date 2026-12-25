import { useState } from 'react';
import { arrowsFor } from './arrows.js';
import BoardEditor from './BoardEditor.jsx';
import Choice from './Choice.jsx';
import LineViewer from './LineViewer.jsx';
import MovePlayer from './MovePlayer.jsx';

const MODES = [['fix', 'Fix pieces'], ['play', 'Play moves']];

function boardFor(mode, { position, lines, preview, history }, { onChange, onPlay }, modeChoice) {
  if (preview) {
    return (
      <LineViewer
        position={position}
        preview={preview}
        onStep={(step) => onChange({ type: 'linePreviewed', line: preview.line, step })}
        onClose={() => onChange({ type: 'previewClosed' })}
      />
    );
  }
  const shared = {
    position,
    line: lines[0],
    arrows: arrowsFor(lines),
    canUndo: history.length > 0,
    onUndo: () => onChange({ type: 'undone' }),
  };
  if (mode === 'play') return <MovePlayer {...shared} onPlay={onPlay}>{modeChoice}</MovePlayer>;
  return (
    <BoardEditor
      {...shared}
      onPlace={(square, piece) => onChange({ type: 'piecePlaced', square, piece })}
      onClear={() => onChange({ type: 'boardCleared' })}
    >
      {modeChoice}
    </BoardEditor>
  );
}

export default function BoardArea({ session, ...actions }) {
  const [mode, setMode] = useState('fix');
  const modeChoice = <Choice label="Tap the board to" name="mode" value={mode} options={MODES} onChoose={setMode} />;
  return <section className="editor" aria-label="Board">{boardFor(mode, session, actions, modeChoice)}</section>;
}

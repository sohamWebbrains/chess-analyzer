import { useRef, useState } from 'react';
import { arrowsFor } from './arrows.js';
import BoardEditor from './BoardEditor.jsx';
import Choice from './Choice.jsx';
import LineViewer from './LineViewer.jsx';
import MovePlayer from './MovePlayer.jsx';

const MODES = [['fix', 'Fix pieces'], ['play', 'Play moves']];

export default function BoardArea({ session, onChange, onPlay, children }) {
  const { status, job, position, lines, preview, history } = session;
  const [mode, setMode] = useState('fix');
  const area = useRef(null);

  const closePreview = () => {
    if (area.current.contains(document.activeElement)) area.current.focus();
    onChange({ type: 'previewClosed' });
  };

  const showLine = () => (
    <LineViewer
      position={position}
      preview={preview}
      onStep={(step) => onChange({ type: 'linePreviewed', line: preview.line, step })}
      onClose={closePreview}
    >
      {children}
    </LineViewer>
  );

  const showPosition = () => {
    const shared = {
      position,
      line: lines[0],
      arrows: arrowsFor(lines),
      revealFor: status === 'analyzing' ? job : null,
      canUndo: history.length > 0,
      onUndo: () => onChange({ type: 'undone' }),
      children: (
        <>
          {children}
          <Choice label="Tap the board to" name="mode" value={mode} options={MODES} onChoose={setMode} />
        </>
      ),
    };
    if (mode === 'play') return <MovePlayer {...shared} onPlay={onPlay} />;
    return (
      <BoardEditor
        {...shared}
        onPlace={(square, piece) => onChange({ type: 'piecePlaced', square, piece })}
        onClear={() => onChange({ type: 'boardCleared' })}
      />
    );
  };

  return <section className="editor" aria-label="Board" tabIndex={-1} ref={area}>{preview ? showLine() : showPosition()}</section>;
}

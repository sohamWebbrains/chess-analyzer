import BoardEditor from './components/BoardEditor.jsx';
import CropBox from './components/CropBox.jsx';
import FenText from './components/FenText.jsx';
import ImageInput from './components/ImageInput.jsx';
import OriginalCrop from './components/OriginalCrop.jsx';
import PositionControls from './components/PositionControls.jsx';
import StatusMessage from './components/StatusMessage.jsx';
import { fenOf, issueOf } from './lib/boardPosition.js';
import { createEngine } from './lib/engine.js';
import { moveSquares } from './lib/moveText.js';
import { createVision } from './lib/vision.js';
import { statusText } from './state/statusText.js';
import { useSession } from './state/useSession.js';

const engine = createEngine();
const vision = createVision();

function arrowsFor(lines) {
  if (!lines.length) return [];
  const { from, to } = moveSquares(lines[0].moves[0]);
  return [{ startSquare: from, endSquare: to, color: '#1a7f37' }];
}

export default function App() {
  const { session, change, analyze, openImage, readSquare, readAgain } = useSession({ vision, engine });
  const { status, image, position, history, lines, problem, isCropping } = session;
  const canAnalyze = position?.turn && status !== 'analyzing' && !issueOf(position);

  return (
    <main>
      <h1>Offline chess move finder</h1>
      <ImageInput onImage={openImage} onFen={(parsed) => change({ type: 'fenLoaded', parsed })} />
      <StatusMessage {...statusText(session)} />
      {problem?.next === 'retry' && <button type="button" onClick={readAgain}>Try again</button>}
      {isCropping && (
        <CropBox
          key={image.url}
          url={image.url}
          start={image.box ?? null}
          onRead={readSquare}
          onCancel={position && (() => change({ type: 'cropClosed' }))}
        />
      )}
      {position && !isCropping && (
        <div className="workspace">
          {image && <OriginalCrop image={image} onSelect={() => change({ type: 'cropOpened' })} />}
          <BoardEditor
            position={position}
            arrows={arrowsFor(lines)}
            canUndo={history.length > 0}
            onPlace={(square, piece) => change({ type: 'piecePlaced', square, piece })}
            onUndo={() => change({ type: 'undone' })}
            onClear={() => change({ type: 'boardCleared' })}
          />
          <div className="setup">
            <PositionControls position={position} onChange={change} />
            <button type="button" className="main" disabled={!canAnalyze} onClick={analyze}>Best move</button>
            <FenText fen={fenOf(position)} canCopy={Boolean(position.turn)} />
          </div>
        </div>
      )}
    </main>
  );
}

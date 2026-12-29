import AnalysisPanel from './components/AnalysisPanel.jsx';
import BoardArea from './components/BoardArea.jsx';
import CropBox from './components/CropBox.jsx';
import FenText from './components/FenText.jsx';
import ImageInput from './components/ImageInput.jsx';
import KeyboardHelp from './components/KeyboardHelp.jsx';
import OriginalCrop from './components/OriginalCrop.jsx';
import PositionControls from './components/PositionControls.jsx';
import ReaderProgress from './components/ReaderProgress.jsx';
import StatusMessage from './components/StatusMessage.jsx';
import SuggestedLines from './components/SuggestedLines.jsx';
import UpdateNotice from './components/UpdateNotice.jsx';
import { fenOf, issueOf } from './lib/boardPosition.js';
import { createEngine } from './lib/engine.js';
import { createVision } from './lib/vision.js';
import { statusText } from './state/statusText.js';
import { useNarrowScreen } from './state/useNarrowScreen.js';
import { useOffline } from './state/useOffline.js';
import { useReaderSettled } from './state/useReader.js';
import { useSession } from './state/useSession.js';

const engine = createEngine();
const vision = createVision();

export default function App() {
  const { session, seconds, setSeconds, change, play, analyze, stop, openImage, readSquare, readAgain } = useSession({ vision, engine });
  const { status, image, position, lines, preview, problem, isCropping } = session;
  const offline = useOffline(useReaderSettled(vision));
  const isNarrow = useNarrowScreen();
  const suggestions = lines.length > 0 && (
    <SuggestedLines
      fen={fenOf(position)}
      lines={lines}
      preview={preview}
      onPreview={(line, step) => change({ type: 'linePreviewed', line, step })}
    />
  );

  return (
    <main>
      <h1>Offline chess move finder</h1>
      <div className="notices">
        <ReaderProgress vision={vision} />
        {offline.hasUpdate && <UpdateNotice onUpdate={offline.applyUpdate} onPostpone={offline.postpone} />}
      </div>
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
        <div className={image ? 'workspace with-picture' : 'workspace'}>
          {image && <OriginalCrop image={image} onSelect={() => change({ type: 'cropOpened' })} />}
          <BoardArea session={session} onChange={change} onPlay={play}>{isNarrow && suggestions}</BoardArea>
          <div className="setup">
            <PositionControls position={position} onChange={change} />
            <AnalysisPanel
              hasLines={lines.length > 0}
              isThinking={status === 'analyzing'}
              canAnalyze={Boolean(position.turn) && !issueOf(position)}
              seconds={seconds}
              onSeconds={setSeconds}
              onAnalyze={analyze}
              onStop={stop}
            >
              {!isNarrow && suggestions}
            </AnalysisPanel>
            <FenText fen={fenOf(position)} canCopy={Boolean(position.turn)} />
            <KeyboardHelp />
          </div>
        </div>
      )}
      <p role="status" className="saved">{offline.isSaved && 'Saved on this device. This app works without internet.'}</p>
      <footer><a href="licences.txt" target="_blank" rel="noreferrer">Licences and credits</a></footer>
    </main>
  );
}

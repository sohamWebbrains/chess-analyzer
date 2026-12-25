import Choice from './Choice.jsx';
import SuggestedLines from './SuggestedLines.jsx';

const THINK_TIMES = [[1, '1 s'], [3, '3 s'], [10, '10 s']];

const isDoubleClick = ({ detail }) => detail > 1;

export default function AnalysisPanel({ fen, lines, preview, isThinking, canAnalyze, seconds, onSeconds, onAnalyze, onStop, onPreview }) {
  const press = (event) => {
    if (!isThinking) onAnalyze();
    else if (!isDoubleClick(event)) onStop();
  };
  const startLabel = lines.length ? 'Analyze again' : 'Best move';
  return (
    <section className="analysis" aria-label="Analysis">
      <Choice label="Think time" name="seconds" value={seconds} options={THINK_TIMES} disabled={isThinking} onChoose={onSeconds} />
      <button type="button" className="main" disabled={!isThinking && !canAnalyze} onClick={press}>{isThinking ? 'Stop' : startLabel}</button>
      {lines.length > 0 && <SuggestedLines fen={fen} lines={lines} preview={preview} onPreview={onPreview} />}
    </section>
  );
}

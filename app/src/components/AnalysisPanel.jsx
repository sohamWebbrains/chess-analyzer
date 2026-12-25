import Choice from './Choice.jsx';

const THINK_TIMES = [[1, '1 s'], [3, '3 s'], [10, '10 s']];

const isDoubleClick = ({ detail }) => detail > 1;

export default function AnalysisPanel({ hasLines, isThinking, canAnalyze, seconds, onSeconds, onAnalyze, onStop, children }) {
  const press = (event) => {
    if (!isThinking) onAnalyze();
    else if (!isDoubleClick(event)) onStop();
  };
  const startLabel = hasLines ? 'Analyze again' : 'Best move';
  return (
    <section className="analysis" aria-label="Analysis">
      <Choice label="Think time" name="seconds" value={seconds} options={THINK_TIMES} disabled={isThinking} onChoose={onSeconds} />
      <div className="start-bar">
        <button type="button" className="main" disabled={!isThinking && !canAnalyze} onClick={press}>{isThinking ? 'Stop' : startLabel}</button>
      </div>
      {children}
    </section>
  );
}

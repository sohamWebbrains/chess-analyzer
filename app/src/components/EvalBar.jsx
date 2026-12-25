import { scoreText } from '../lib/moveText.js';
import { whiteShare } from '../lib/winChance.js';

export default function EvalBar({ line, bottom }) {
  const share = line ? whiteShare(line) : 0.5;
  return (
    <div className={`eval-bar ${bottom === 'w' ? 'white-below' : 'white-above'}`} role="img" aria-label={line ? `Evaluation: ${scoreText(line)}` : 'No evaluation yet'}>
      <div className="eval-white" style={{ height: `${share * 100}%` }} />
    </div>
  );
}

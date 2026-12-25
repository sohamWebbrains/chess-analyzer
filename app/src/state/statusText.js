import { fenOf, issueOf } from '../lib/boardPosition.js';
import { moveName, scoreText } from '../lib/moveText.js';

function bestMove({ position, lines: [best] }) {
  return `Best move: ${moveName(fenOf(position), best.moves[0])} (${scoreText(best)}, depth ${best.depth})`;
}

function reviewText({ position, image, history }) {
  const start = image && !history.length ? 'Board read. Check it against your screenshot' : 'Check the board';
  return `${start}, then ${position.turn ? 'press Best move' : 'choose who is to move'}.`;
}

export function statusText(session) {
  if (session.problem) return { text: session.problem.message, isProblem: true };
  if (session.isCropping) return { text: 'Drag a square around the board, then press Read this square.', isProblem: false };
  switch (session.status) {
    case 'reading':
      return { text: 'Reading the board…', isProblem: false };
    case 'analyzing':
      return { text: 'Thinking…', isProblem: false };
    case 'done':
      return { text: bestMove(session), isProblem: false };
    case 'review': {
      const issue = issueOf(session.position);
      return { text: issue ?? reviewText(session), isProblem: issue !== null };
    }
    default:
      return { text: 'Paste, drop or choose a screenshot.', isProblem: false };
  }
}

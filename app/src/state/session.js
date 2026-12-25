import {
  chooseEnPassant, chooseTurn, clearBoard, fenOf, placePiece, playMove, positionFromFen, positionFromReading, relabelBoard, rotateBoard,
  toggleCastling,
} from '../lib/boardPosition.js';

export const EMPTY = {
  status: 'empty',
  job: null,
  image: null,
  position: null,
  history: [],
  lines: [],
  preview: null,
  problem: null,
  isCropping: false,
};

const EDITS = {
  piecePlaced: ({ position }, { square, piece }) => placePiece(position, square, piece),
  boardCleared: ({ position }) => clearBoard(position),
  turnChosen: ({ position }, { turn }) => chooseTurn(position, turn),
  bottomChosen: ({ position }, { bottom }) => {
    if (position.bottom === bottom) return position;
    return position.matchesPicture ? relabelBoard(position) : rotateBoard(position);
  },
  castlingToggled: ({ position }, { right }) => toggleCastling(position, right),
  enPassantChosen: ({ position }, { square }) => chooseEnPassant(position, square),
  movePlayed: ({ position }, { move }) => playMove(position, move),
};

const review = (state, changes) => ({
  ...state, status: 'review', job: null, lines: [], preview: null, problem: null, isCropping: false, ...changes,
});

const isSameGame = (a, b) => a.turn === b.turn && fenOf(a) === fenOf(b);

function moveTo(state, position, history) {
  return isSameGame(position, state.position) ? { ...state, position, history } : review(state, { position, history });
}

function edit(state, action) {
  if (!state.position) return state;
  const position = EDITS[action.type](state, action);
  return position === state.position ? state : moveTo(state, position, [...state.history, state.position]);
}

const RESULTS = {
  readFinished: (state, { reading }) => review(state, {
    image: { ...state.image, ...reading.image, box: reading.box },
    position: positionFromReading(reading),
  }),
  readFailed: (state, { message, next }) => ({
    ...state,
    status: 'error',
    job: null,
    problem: { message, next },
    isCropping: next === 'crop',
  }),
  searchUpdated: (state, { lines }) => ({ ...state, lines }),
  searchFinished: (state, { lines }) => (lines.length ? { ...state, status: 'done', job: null, lines } : review(state)),
  searchFailed: (state, { message }) => ({ ...state, status: 'error', job: null, problem: { message, next: 'analyze' } }),
};

export function reduce(state, action) {
  if (EDITS[action.type]) return edit(state, action);
  if (RESULTS[action.type]) return action.job === state.job ? RESULTS[action.type](state, action) : state;
  switch (action.type) {
    case 'readStarted':
      return { ...EMPTY, status: 'reading', job: action.job, image: action.image };
    case 'fenLoaded':
      return review(EMPTY, { position: positionFromFen(action.parsed) });
    case 'searchStarted':
      return { ...state, status: 'analyzing', job: action.job, lines: [], preview: null, problem: null };
    case 'linePreviewed':
      return { ...state, preview: { line: action.line, step: action.step } };
    case 'previewClosed':
      return { ...state, preview: null };
    case 'undone':
      return state.history.length ? moveTo(state, state.history.at(-1), state.history.slice(0, -1)) : state;
    case 'cropOpened':
      return review(state, { isCropping: true });
    case 'cropClosed':
      return review(state);
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

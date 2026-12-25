import {
  chooseEnPassant, chooseTurn, clearBoard, placePiece, positionFromFen, positionFromReading, relabelBoard, rotateBoard, toggleCastling,
} from '../lib/boardPosition.js';

export const EMPTY = {
  status: 'empty',
  job: null,
  image: null,
  position: null,
  history: [],
  lines: [],
  problem: null,
  isCropping: false,
};

const EDITS = {
  piecePlaced: ({ position }, { square, piece }) => placePiece(position, square, piece),
  boardCleared: ({ position }) => clearBoard(position),
  turnChosen: ({ position }, { turn }) => chooseTurn(position, turn),
  bottomChosen: ({ position, image }, { bottom }) => {
    if (position.bottom === bottom) return position;
    return image ? relabelBoard(position) : rotateBoard(position);
  },
  castlingToggled: ({ position }, { right }) => toggleCastling(position, right),
  enPassantChosen: ({ position }, { square }) => chooseEnPassant(position, square),
};

const review = (state, changes) => ({ ...state, status: 'review', job: null, lines: [], problem: null, isCropping: false, ...changes });

function edit(state, action) {
  if (!state.position) return state;
  const position = EDITS[action.type](state, action);
  return position === state.position ? state : review(state, { position, history: [...state.history, state.position] });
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
      return { ...state, status: 'analyzing', job: action.job, lines: [], problem: null };
    case 'undone':
      return state.history.length ? review(state, { position: state.history.at(-1), history: state.history.slice(0, -1) }) : state;
    case 'cropOpened':
      return review(state, { isCropping: true });
    case 'cropClosed':
      return review(state);
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

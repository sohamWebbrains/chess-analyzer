import { Chess } from 'chess.js';
import { moveSquares } from './moveText.js';
import { EMPTY_SQUARE } from './pieceNames.js';
import { enPassantSquares, fromFen, possibleCastling, problem, toFen } from './position.js';

const ALL_SURE = Array(64).fill(1);
export const UNSURE_BELOW = 0.9;

const otherSide = (side) => (side === 'w' ? 'b' : 'w');

export const castlingChoices = ({ pieces, bottom }) => [...possibleCastling(pieces, bottom)];

export const enPassantChoices = ({ pieces, bottom, turn }) => (turn ? enPassantSquares(pieces, { bottom, turn }) : []);

export const fenOf = (position) => toFen(position.pieces, { ...position, turn: position.turn || 'w' });

export const unsureSquares = ({ confidence }) => [...confidence.keys()].filter((square) => confidence[square] < UNSURE_BELOW);

export function positionFromReading({ squares, bottom, turn }) {
  const pieces = squares.map(({ piece }) => piece);
  return {
    pieces,
    confidence: squares.map(({ confidence }) => confidence),
    bottom,
    turn: turn ?? '',
    castling: possibleCastling(pieces, bottom),
    enPassant: '',
    matchesPicture: true,
  };
}

export const positionFromFen = (parsed) => ({ ...parsed, confidence: ALL_SURE, matchesPicture: false });

function dropImpossible(before, position) {
  const wasPossible = castlingChoices(before);
  const isKept = (right) => before.castling.includes(right) || !wasPossible.includes(right);
  return {
    ...position,
    castling: castlingChoices(position).filter(isKept).join(''),
    enPassant: enPassantChoices(position).includes(position.enPassant) ? position.enPassant : '',
  };
}

export function placePiece(position, square, piece) {
  if (position.pieces[square] === piece && position.confidence[square] === 1) return position;
  return dropImpossible(position, {
    ...position,
    pieces: position.pieces.with(square, piece),
    confidence: position.confidence.with(square, 1),
  });
}

export function clearBoard(position) {
  if (position.pieces.every((piece) => piece === EMPTY_SQUARE)) return position;
  return { ...position, pieces: Array(64).fill(EMPTY_SQUARE), confidence: ALL_SURE, castling: '', enPassant: '' };
}

export function chooseTurn(position, turn) {
  return position.turn === turn ? position : dropImpossible(position, { ...position, turn });
}

export function relabelBoard(position) {
  const bottom = otherSide(position.bottom);
  return { ...position, bottom, castling: possibleCastling(position.pieces, bottom), enPassant: '' };
}

export function rotateBoard(position) {
  return {
    ...position,
    bottom: otherSide(position.bottom),
    pieces: position.pieces.toReversed(),
    confidence: position.confidence.toReversed(),
  };
}

export function toggleCastling(position, right) {
  const isKept = (choice) => (choice === right) !== position.castling.includes(choice);
  return { ...position, castling: castlingChoices(position).filter(isKept).join('') };
}

export function chooseEnPassant(position, enPassant) {
  return { ...position, enPassant };
}

export function playMove(position, move) {
  const game = new Chess(fenOf(position));
  game.move(moveSquares(move));
  const next = fromFen(game.fen(), position.bottom);
  const isSame = (square) => next.pieces[square] === position.pieces[square];
  return { ...next, confidence: position.confidence.map((value, square) => (isSame(square) ? value : 1)), matchesPicture: false };
}

export function issueOf(position) {
  if (position.turn) return problem(fenOf(position));
  const [forWhite, forBlack] = ['w', 'b'].map((turn) => problem(fenOf({ ...position, turn })));
  return forWhite === forBlack ? forWhite : null;
}

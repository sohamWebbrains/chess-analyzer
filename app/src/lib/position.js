import { Chess, validateFen } from 'chess.js';

const FILES = [...'abcdefgh'];
const SIDES = [
  { name: 'White', pieces: 'PNBRQK' },
  { name: 'Black', pieces: 'pnbrqk' },
];
const CASTLING = [
  { right: 'K', king: 60, rook: 63 },
  { right: 'Q', king: 60, rook: 56 },
  { right: 'k', king: 4, rook: 7 },
  { right: 'q', king: 4, rook: 0 },
];

const IF_WRONG = 'If that looks wrong, fix the board or the side to move.';

const flipIfBlack = (pieces, bottom) => (bottom === 'w' ? [...pieces] : [...pieces].reverse());

export function toFen(pieces, { bottom, turn, castling = '', enPassant = '' }) {
  const board = flipIfBlack(pieces, bottom);
  const rows = Array.from({ length: 8 }, (_, row) =>
    board.slice(row * 8, row * 8 + 8).join('').replace(/\.+/g, (empty) => empty.length));
  return `${rows.join('/')} ${turn} ${castling || '-'} ${enPassant || '-'} 0 1`;
}

export function fromFen(text, bottom = 'w') {
  const [placement, turn = 'w', castling, enPassant] = text.trim().split(/\s+/);
  const rows = placement.split('/').map((row) => row.replace(/[1-8]/g, (count) => '.'.repeat(count)));
  if (rows.length !== 8) throw new Error('This is not a FEN. It needs 8 rows separated by "/".');
  const badRow = rows.findIndex((row) => !/^[.PNBRQKpnbrqk]{8}$/.test(row));
  if (badRow !== -1) throw new Error(`Row ${badRow + 1} of the FEN is wrong. Each row must describe exactly 8 squares.`);
  if (turn !== 'w' && turn !== 'b') throw new Error('The side to move in the FEN must be "w" or "b".');

  const pieces = flipIfBlack(rows.join(''), bottom);
  const possible = possibleCastling(pieces, bottom);
  return {
    pieces,
    bottom,
    turn,
    castling: castling === undefined ? possible : [...possible].filter((right) => castling.includes(right)).join(''),
    enPassant: enPassantSquares(pieces, { bottom, turn }).includes(enPassant) ? enPassant : '',
  };
}

export function possibleCastling(pieces, bottom) {
  const board = flipIfBlack(pieces, bottom);
  return CASTLING.filter(({ right, king, rook }) => {
    const [kingPiece, rookPiece] = right < 'a' ? 'KR' : 'kr';
    return board[king] === kingPiece && board[rook] === rookPiece;
  }).map(({ right }) => right).join('');
}

export function enPassantSquares(pieces, { bottom, turn }) {
  const board = flipIfBlack(pieces, bottom);
  const [enemyPawn, startRow, targetRow, pawnRow] = turn === 'w' ? ['p', 1, 2, 3] : ['P', 6, 5, 4];
  return FILES.flatMap((file, column) => {
    const at = (row) => board[row * 8 + column];
    if (at(startRow) !== '.' || at(targetRow) !== '.' || at(pawnRow) !== enemyPawn) return [];
    const enPassant = `${file}${8 - targetRow}`;
    const fen = toFen(pieces, { bottom, turn, enPassant });
    const canCapture = validateFen(fen).ok && new Chess(fen).moves({ verbose: true }).some((move) => move.isEnPassant());
    return canCapture ? [enPassant] : [];
  });
}

function materialProblem(pieces, side) {
  const count = (piece) => pieces.filter((other) => other === piece).length;
  const [pawns, knights, bishops, rooks, queens, kings] = [...side.pieces].map(count);
  if (kings === 0) return `${side.name} has no king. Add it to the board.`;
  if (kings > 1) return `${side.name} has ${kings} kings. Keep only one.`;
  if (pawns > 8) return `${side.name} has ${pawns} pawns. A side can have at most 8, so remove the extra ones.`;
  const promoted = [knights - 2, bishops - 2, rooks - 2, queens - 1].reduce((sum, extra) => sum + Math.max(0, extra), 0);
  if (promoted > 8 - pawns) return `${side.name} has more pieces than a real game allows. Look for a misread piece.`;
  return null;
}

export function problem(fen) {
  let pieces;
  try {
    ({ pieces } = fromFen(fen));
  } catch (error) {
    return error.message;
  }
  const material = SIDES.map((side) => materialProblem(pieces, side)).find(Boolean);
  if (material) return material;
  if ([...pieces.slice(0, 8), ...pieces.slice(56)].some((piece) => piece === 'P' || piece === 'p')) {
    return 'A pawn cannot stand on the first or last row. Remove it or change it to another piece.';
  }
  const format = validateFen(fen);
  if (!format.ok) return `${format.error}.`;

  const game = new Chess(fen);
  const [mover, waiting] = game.turn() === 'w' ? ['White', 'Black'] : ['Black', 'White'];
  const [waitingKing] = game.findPiece({ type: 'k', color: waiting[0].toLowerCase() });
  if (game.isAttacked(waitingKing, game.turn())) {
    return `${waiting} is in check, but it is ${mover}'s turn. Change the side to move or fix the board.`;
  }
  if (game.isCheckmate()) return `This is already checkmate. ${waiting} has won. ${IF_WRONG}`;
  if (game.isStalemate()) return `This is already stalemate. ${mover} has no legal move. ${IF_WRONG}`;
  return null;
}

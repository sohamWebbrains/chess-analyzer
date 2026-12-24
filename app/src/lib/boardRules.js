export const PIECES = [...'.PNBRQKpnbrqk'];

const WHITE_KING = PIECES.indexOf('K');
const BLACK_KING = PIECES.indexOf('k');
const PAWNS = [PIECES.indexOf('P'), PIECES.indexOf('p')];
const KINGS = [WHITE_KING, BLACK_KING];

const isEdgeRow = (square) => square < 8 || square > 55;

function bestWithoutKings(chances, square) {
  let best = 0;
  chances.forEach((chance, piece) => {
    if (KINGS.includes(piece) || (PAWNS.includes(piece) && isEdgeRow(square))) return;
    if (chance > chances[best]) best = piece;
  });
  return best;
}

export function settlePieces(squares) {
  const others = squares.map(bestWithoutKings);
  const gain = (square, king) => Math.log(squares[square][king] + 1e-30) - Math.log(squares[square][others[square]] + 1e-30);
  let kings = { gain: -Infinity };
  for (let white = 0; white < squares.length; white++) {
    for (let black = 0; black < squares.length; black++) {
      const total = gain(white, WHITE_KING) + gain(black, BLACK_KING);
      if (white !== black && total > kings.gain) kings = { white, black, gain: total };
    }
  }
  return squares.map((chances, square) => {
    let piece = others[square];
    if (square === kings.white) piece = WHITE_KING;
    if (square === kings.black) piece = BLACK_KING;
    return { piece: PIECES[piece], confidence: chances[piece] };
  });
}

function averageRow(pieces, isMine) {
  const rows = pieces.flatMap((piece, square) => (isMine(piece) ? [Math.floor(square / 8)] : []));
  return rows.reduce((sum, row) => sum + row, 0) / (rows.length || 1);
}

export function guessBottom(pieces) {
  const white = averageRow(pieces, (piece) => piece >= 'A' && piece <= 'Z');
  const black = averageRow(pieces, (piece) => piece >= 'a');
  return white >= black ? 'w' : 'b';
}

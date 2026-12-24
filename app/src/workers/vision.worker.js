import { guessBottom, settlePieces } from '../lib/boardRules.js';
import { findBoard, MIN_SCORE } from '../lib/findBoard.js';
import { decodeImage } from '../lib/image.js';
import { findHighlights, sideToMove } from '../lib/lastMove.js';
import { cropBoard, loadModel, readSquares } from '../lib/readBoard.js';
import { ReadingProblem } from '../lib/readingProblem.js';

const HIGHLIGHT_SIDE = 512;
const NO_BOARD = 'No board found. Crop the image closer to the board and try again.';
const UNEXPECTED = 'Something went wrong while reading the board. Try again.';

async function readScreenshot(file) {
  const { canvas, scale, pixels } = await decodeImage(file);
  const found = findBoard(pixels);
  if (found.score < MIN_SCORE) throw new ReadingProblem(NO_BOARD);
  const squares = settlePieces(await readSquares(canvas, found));
  const pieces = squares.map(({ piece }) => piece);
  const bottom = guessBottom(pieces);
  return {
    box: { x: found.x / scale, y: found.y / scale, size: found.size / scale, score: found.score },
    squares,
    bottom,
    turn: sideToMove(pieces, bottom, findHighlights(cropBoard(canvas, found, HIGHLIGHT_SIDE))),
  };
}

self.onmessage = async ({ data: { id, file } }) => {
  try {
    self.postMessage({ id, reading: await readScreenshot(file) });
  } catch (error) {
    self.postMessage({ id, problem: error instanceof ReadingProblem ? error.message : UNEXPECTED });
  }
};

loadModel().catch(() => {});

import { guessBottom, settlePieces } from '../lib/boardRules.js';
import { findBoard, MIN_SCORE, SMALLEST_IMAGE } from '../lib/findBoard.js';
import { decodeImage } from '../lib/image.js';
import { findHighlights, sideToMove } from '../lib/lastMove.js';
import { placeBoard } from '../lib/placeBoard.js';
import { cropBoard, loadModel, readSquares } from '../lib/readBoard.js';
import { ReadingProblem } from '../lib/readingProblem.js';

const HIGHLIGHT_SIDE = 512;
const ALMOST = 0.99;
const NO_BOARD = 'No board found. Drag a square around the board below, then press Read this square.';
const TOO_SMALL = 'This image is too small to read. Take a larger screenshot of the board.';
const UNEXPECTED = 'Something went wrong while reading the board. Try again.';

let modelUrl = null;

const report = (share) => self.postMessage({ share });

async function getModel() {
  try {
    const model = await loadModel(modelUrl, (share) => report(share * ALMOST));
    report(1);
    return model;
  } catch (error) {
    report(null);
    throw error;
  }
}

const resize = ({ x, y, size }, scale) => ({ x: x * scale, y: y * scale, size: size * scale });

function locateBoard(pixels, drawn) {
  if (drawn) return placeBoard(pixels, drawn);
  const found = findBoard(pixels);
  if (found.score < MIN_SCORE) throw new ReadingProblem(NO_BOARD, 'crop');
  return found;
}

async function readScreenshot(file, drawn) {
  const { canvas, original, scale, pixels } = await decodeImage(file);
  if (Math.min(original.width, original.height) < SMALLEST_IMAGE) throw new ReadingProblem(TOO_SMALL);
  const found = locateBoard(pixels, drawn && resize(drawn, scale));
  const squares = settlePieces(await readSquares(await getModel(), canvas, found));
  const pieces = squares.map(({ piece }) => piece);
  const bottom = guessBottom(pieces);
  return {
    image: original,
    box: { ...resize(found, 1 / scale), score: found.score },
    squares,
    bottom,
    turn: sideToMove(pieces, bottom, findHighlights(cropBoard(canvas, found, HIGHLIGHT_SIDE))),
  };
}

async function answer({ id, file, drawn }) {
  try {
    self.postMessage({ id, reading: await readScreenshot(file, drawn) });
  } catch (error) {
    const { message, next } = error instanceof ReadingProblem ? error : new ReadingProblem(UNEXPECTED, 'retry');
    self.postMessage({ id, problem: message, next });
  }
}

self.onmessage = ({ data }) => {
  if (!data.modelUrl) {
    answer(data);
    return;
  }
  modelUrl = data.modelUrl;
  getModel().catch(() => {});
};

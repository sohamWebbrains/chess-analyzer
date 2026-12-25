import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import * as ort from 'onnxruntime-web/wasm';
import { PIECES } from './boardRules.js';
import { downloadAll } from './download.js';
import { ReadingProblem } from './readingProblem.js';

const SQUARE = 32;
const SIDE = SQUARE * 8;
const NOT_LOADED = 'The board reader did not load. Check your connection and try again.';

ort.env.wasm.numThreads = 1;

let session = null;

async function startModel(modelUrl, onShare) {
  const [runtime, model] = await downloadAll([runtimeUrl, modelUrl], import.meta.env.READER_BYTES, onShare);
  ort.env.wasm.wasmBinary = runtime.buffer;
  return ort.InferenceSession.create(model);
}

export function loadModel(modelUrl, onShare) {
  session ??= startModel(modelUrl, onShare).catch(() => {
    session = null;
    throw new ReadingProblem(NOT_LOADED, 'retry');
  });
  return session;
}

export function cropBoard(canvas, { x, y, size }, side) {
  const context = new OffscreenCanvas(side, side).getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, x, y, size, size, 0, 0, side, side);
  return context.getImageData(0, 0, side, side);
}

function toSquares({ data }) {
  const squares = new Float32Array(64 * 3 * SQUARE * SQUARE);
  let next = 0;
  for (let square = 0; square < 64; square++) {
    const top = Math.floor(square / 8) * SQUARE;
    const left = (square % 8) * SQUARE;
    for (let channel = 0; channel < 3; channel++) {
      for (let y = top; y < top + SQUARE; y++) {
        for (let x = left; x < left + SQUARE; x++) squares[next++] = data[(y * SIDE + x) * 4 + channel];
      }
    }
  }
  return squares;
}

export function toChances(scores) {
  const highest = Math.max(...scores);
  const weights = Array.from(scores, (score) => Math.exp(score - highest));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

export async function readSquares(model, canvas, box) {
  const input = new ort.Tensor('float32', toSquares(cropBoard(canvas, box, SIDE)), [64, 3, SQUARE, SQUARE]);
  const { scores } = await model.run({ squares: input });
  const kinds = PIECES.length;
  return Array.from({ length: 64 }, (_, square) => toChances(scores.data.subarray(square * kinds, (square + 1) * kinds)));
}

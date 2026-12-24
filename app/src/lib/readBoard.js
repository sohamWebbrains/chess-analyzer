import * as ort from 'onnxruntime-web/wasm';
ort.env.wasm.numThreads = 1;             // no special server headers needed

const LABELS = ['.', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'];   // same order as training
const SIZE = 32;
let session;
export const loadModel = () => (session ??= ort.InferenceSession.create('/model/squarenet.onnx'));

// source: image or canvas. box: {x, y, size} from findBoard. Returns 64 {piece, confidence}, top-left first.
export async function readBoard(source, box) {
  const n = SIZE * 8, c = new OffscreenCanvas(n, n), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, box.x, box.y, box.size, box.size, 0, 0, n, n);
  const px = ctx.getImageData(0, 0, n, n).data, input = new Float32Array(64 * 3 * SIZE * SIZE);
  for (let sq = 0; sq < 64; sq++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const p = (((sq >> 3) * SIZE + y) * n + (sq % 8) * SIZE + x) * 4;
    for (let ch = 0; ch < 3; ch++) input[(sq * 3 + ch) * SIZE * SIZE + y * SIZE + x] = px[p + ch];
  }
  const s = await loadModel();
  const { scores } = await s.run({ squares: new ort.Tensor('float32', input, [64, 3, SIZE, SIZE]) });
  return Array.from({ length: 64 }, (_, sq) => {
    const row = scores.data.subarray(sq * 13, sq * 13 + 13), top = row.indexOf(Math.max(...row));
    const sum = row.reduce((a, v) => a + Math.exp(v - row[top]), 0);
    return { piece: LABELS[top], confidence: 1 / sum };
  });
}

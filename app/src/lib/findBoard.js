// Finds a flat chessboard in a screenshot. Input: canvas ImageData. Output: {x, y, size, score} in pixels.
// Idea: at the 49 inner corners of a board, light and dark squares always meet in the same alternating pattern.
export function findBoard({ data, width, height }) {
  const k = Math.max(1, Math.min(width, height) / 360);            // work on a small grey copy
  const W = Math.floor(width / k), H = Math.floor(height / k), g = new Float32Array(W * H);
  const sum = new Float64Array((width + 1) * (height + 1));        // running totals make averaging fast
  for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    row += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    sum[(y + 1) * (width + 1) + x + 1] = sum[y * (width + 1) + x + 1] + row;
  }
  const mean = (x0, y0, x1, y1) => (sum[y1 * (width + 1) + x1] - sum[y0 * (width + 1) + x1] - sum[y1 * (width + 1) + x0] + sum[y0 * (width + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    g[y * W + x] = mean(Math.floor(x * k), Math.floor(y * k), Math.min(width, Math.ceil((x + 1) * k)), Math.min(height, Math.ceil((y + 1) * k)));

  // One corner: both light squares must be brighter than both dark ones. Page background next to the board fails this.
  const corner = (x0, y0, s, i, j) => {
    const d = Math.max(1, s * 0.13), cx = x0 + i * s, cy = y0 + j * s;
    const at = (x, y) => g[Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))];
    const a = at(cx - d, cy - d), b = at(cx + d, cy + d), c = at(cx + d, cy - d), e = at(cx - d, cy + d);
    const v = (i + j) % 2 === 0 ? Math.min(a, b) - Math.max(c, e) : Math.min(c, e) - Math.max(a, b);
    return Math.max(-40, Math.min(40, v));                          // cap, so one strong edge cannot win
  };
  const score = (x0, y0, s) => {
    let hits = 0;                                                   // quick test on 5 corners first
    for (const [i, j] of [[1, 1], [7, 7], [1, 7], [7, 1], [4, 4]]) if (corner(x0, y0, s, i, j) > 3) hits++;
    if (hits < 3) return -99;
    let total = 0;
    for (let j = 1; j < 8; j++) for (let i = 1; i < 8; i++) total += corner(x0, y0, s, i, j);
    return total / 49;
  };
  let best = { score: -1e9 };
  const m = Math.min(W, H), sMax = m / 8, sMin = m * 0.3 / 8;
  for (let s = sMin; s <= sMax + 0.01; s *= 1.02) {
    const step = Math.max(1, s * 0.07);
    for (let y = 0; y <= H - 8 * s + 0.5; y += step) for (let x = 0; x <= W - 8 * s + 0.5; x += step) {
      const v = score(x, y, s); if (v > best.score) best = { x, y, s, score: v };
    }
  }
  // Fine-tune on the full-size image: slide each of the 7 inner lines' fit in small steps.
  const G = new Float32Array(width * height);
  for (let i = 0; i < G.length; i++) G[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
  let b = { x: best.x * k, y: best.y * k, s: best.s * k, score: 0 };
  const edge = (x0, y0, s) => {                                     // contrast exactly across the inner lines
    let t = 0;
    for (let i = 1; i < 8; i++) for (let j = 0; j < 8; j++) for (const f of [0.06, 0.94]) {
      const p = (x, y) => G[Math.min(height - 1, Math.max(0, Math.round(y))) * width + Math.min(width - 1, Math.max(0, Math.round(x)))];
      const sg = (i + j) % 2 ? 1 : -1, a = x0 + i * s, c = y0 + (j + f) * s, a2 = y0 + i * s, c2 = x0 + (j + f) * s;
      t += Math.max(-40, Math.min(40, sg * (p(a - 1.5, c) - p(a + 0.5, c)))) + Math.max(-40, Math.min(40, sg * (p(c2, a2 - 1.5) - p(c2, a2 + 0.5))));
    }
    return t / 224;
  };
  for (const r of [0.05, 0.02, 0.008]) {
    const c = { ...b }; c.score = b.score = edge(b.x, b.y, b.s);
    for (let ds = -4; ds <= 4; ds++) for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
      const s = c.s * (1 + ds * r / 8), x = c.x + dx * r * c.s - (s - c.s) * 4, y = c.y + dy * r * c.s - (s - c.s) * 4, v = edge(x, y, s);
      if (v > b.score) b = { x, y, s, score: v };
    }
  }
  return { x: b.x, y: b.y, size: b.s * 8, score: best.score };
}

import { useEffect, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { findBoard } from './lib/findBoard.js';
import { loadModel, readBoard } from './lib/readBoard.js';
import { possibleCastling, toFen } from './lib/position.js';
import { createEngine } from './lib/engine.js';

const MIN_SCORE = 12;
const engine = createEngine();
const ORDER = '.PNBRQKpnbrqk';
const squareIndex = (sq, bottom) => { const i = (8 - sq[1]) * 8 + sq.charCodeAt(0) - 97; return bottom === 'w' ? i : 63 - i; };
const squareName = (i, bottom) => { const k = bottom === 'w' ? i : 63 - i; return 'abcdefgh'[k % 8] + (8 - (k >> 3)); };

function guessBottom(p) {
  const avg = (t) => { const r = p.flatMap((c, i) => (t(c) ? [i >> 3] : [])); return r.reduce((a, b) => a + b, 0) / (r.length || 1); };
  return avg((c) => c >= 'A' && c <= 'Z') >= avg((c) => c >= 'a') ? 'w' : 'b';
}

export default function App() {
  const [squares, setSquares] = useState(null), [bottom, setBottom] = useState('w'), [turn, setTurn] = useState('w');
  const [castling, setCastling] = useState(''), [result, setResult] = useState(null), [msg, setMsg] = useState('Paste, drop or choose a screenshot.');
  const pieces = squares?.map((s) => s.piece), fen = pieces && toFen(pieces, { bottom, turn, castling });

  async function open(file) {
    if (!file) return;
    setResult(null); setMsg('Reading the board…');
    const t = performance.now(), img = await createImageBitmap(file), c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const box = findBoard(x.getImageData(0, 0, c.width, c.height));
    if (box.score < MIN_SCORE) { setSquares(null); setMsg('No board found. Crop the image closer to the board and try again.'); return; }
    const s = await readBoard(c, box), p = s.map((q) => q.piece), b = guessBottom(p);
    setSquares(s); setBottom(b); setCastling(possibleCastling(p, b));
    setMsg(`Board read in ${((performance.now() - t) / 1000).toFixed(1)} s. Check it, then press Best move.`);
  }
  useEffect(() => {
    loadModel();
    const paste = (e) => open([...e.clipboardData.files][0]), over = (e) => e.preventDefault(), drop = (e) => { e.preventDefault(); open(e.dataTransfer.files[0]); };
    addEventListener('paste', paste); addEventListener('dragover', over); addEventListener('drop', drop);
    return () => { removeEventListener('paste', paste); removeEventListener('dragover', over); removeEventListener('drop', drop); };
  }, []);

  const change = (fn) => { fn(); setResult(null); };
  const fix = (sq) => change(() => { const i = squareIndex(sq, bottom), n = ORDER[(ORDER.indexOf(pieces[i]) + 1) % 13]; const s = squares.map((q, k) => (k === i ? { piece: n, confidence: 1 } : q)); setSquares(s); setCastling(possibleCastling(s.map((q) => q.piece), bottom)); });
  async function run() {
    setMsg('Thinking…');
    try {
      const [best] = await engine.analyze(fen, { ms: 3000 });
      const [from, to, promotion] = [best.moves[0].slice(0, 2), best.moves[0].slice(2, 4), best.moves[0][4]];
      const { san } = new Chess(fen).move({ from, to, promotion });
      const score = best.mate === null ? `${best.cp > 0 ? '+' : ''}${best.cp / 100}` : `mate in ${Math.abs(best.mate)}`;
      setResult({ from, to });
      setMsg(`Best move: ${san}  (${score}, depth ${best.depth})`);
    } catch (error) {
      if (error.name !== 'AbortError') setMsg(error.message);
    }
  }
  const unsure = Object.fromEntries((squares ?? []).flatMap((s, i) => (s.confidence < 0.9 ? [[squareName(i, bottom), { boxShadow: 'inset 0 0 0 4px #e08a00' }]] : [])));
  return (
    <main>
      <h1>Offline chess move finder</h1>
      <input type="file" accept="image/*" aria-label="Screenshot" onChange={(e) => open(e.target.files[0])} />
      <p role="status" id="msg">{msg}</p>
      {squares && <>
        <Chessboard options={{ position: fen, boardOrientation: bottom === 'w' ? 'white' : 'black', allowDragging: false, squareStyles: unsure,
          onSquareClick: ({ square }) => fix(square), arrows: result ? [{ startSquare: result.from, endSquare: result.to, color: '#1a7f37' }] : [] }} />
        <p>Wrong piece? Click the square until it is right. Orange squares are unsure.</p>
        <p className="controls">
          <label>To move <select id="turn" value={turn} onChange={(e) => change(() => setTurn(e.target.value))}><option value="w">White</option><option value="b">Black</option></select></label>
          <label>At the bottom <select id="bottom" value={bottom} onChange={(e) => change(() => { setBottom(e.target.value); setCastling(possibleCastling(pieces, e.target.value)); })}><option value="w">White</option><option value="b">Black</option></select></label>
          {[...possibleCastling(pieces, bottom)].map((f) => <label key={f}><input type="checkbox" checked={castling.includes(f)} onChange={() => change(() => setCastling([...'KQkq'].filter((k) => (k === f ? !castling.includes(k) : castling.includes(k))).join('')))} /> {f < 'a' ? 'White' : 'Black'} {f.toLowerCase() === 'k' ? 'O-O' : 'O-O-O'}</label>)}
        </p>
        <button id="go" onClick={run}>Best move</button>
        <p><code id="fen">{fen}</code></p>
      </>}
    </main>
  );
}

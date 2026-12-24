let worker, queue = Promise.resolve();
const start = () => { worker = new Worker('/engine/stockfish-19-lite-single.js'); worker.postMessage('uci'); };

// Returns { move, line, score, mate, depth }. Score is in pawns, from the side to move.
export function bestMove(fen, ms = 3000) {
  const job = () => new Promise((resolve, reject) => {
    if (!worker) start();
    let info = {};
    const stop = (err) => { clearTimeout(timer); worker.terminate(); worker = null; reject(err); };
    const timer = setTimeout(() => stop(new Error('Engine took too long')), ms + 4000);   // hard limit
    worker.onerror = () => stop(new Error('Engine stopped'));
    worker.onmessage = ({ data }) => {
      if (typeof data !== 'string') return;
      const pv = data.match(/ depth (\d+) .*score (cp|mate) (-?\d+) .* pv (.+)$/);
      if (pv) info = { depth: +pv[1], mate: pv[2] === 'mate' ? +pv[3] : null, score: pv[2] === 'cp' ? pv[3] / 100 : null, line: pv[4].split(' ') };
      if (data.startsWith('bestmove')) { clearTimeout(timer); resolve({ move: data.split(' ')[1], ...info }); }
    };
    worker.postMessage('ucinewgame');
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go movetime ${ms}`);
  });
  return (queue = queue.catch(() => {}).then(job));
}

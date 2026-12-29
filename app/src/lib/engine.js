import { Chess } from 'chess.js';
import { assetUrl } from './assetUrl.js';
import { EngineFailure, openEngineWorker } from './engineWorker.js';
import { problem } from './position.js';
import { createLineCollector, parseInfo } from './uci.js';

const ENGINE = 'engine/stockfish-19-lite-single.js';
const ENGINE_CODE = 'engine/stockfish-19-lite-single.wasm';
const START_LIMIT = 30_000;
const REPLY_LIMIT = 4_000;
const START_LATE = 'The engine did not start. Check your connection and try again.';
const SEARCH_LATE = 'The engine took too long. Try again.';
const NO_MOVES = 'The engine found no move. Try again.';

const openWorker = () => new Worker(`${assetUrl(ENGINE)}#${encodeURIComponent(assetUrl(ENGINE_CODE))}`);

const hasEnded = (job) => job.stopped || job.replaced;

export function createEngine({
  createWorker = openWorker,
  startLimit = START_LIMIT,
  replyLimit = REPLY_LIMIT,
} = {}) {
  let connection = null;
  let latest = null;
  let queue = Promise.resolve();

  const disconnect = () => {
    connection?.close();
    connection = null;
  };

  async function connect() {
    if (connection?.hasFailed()) disconnect();
    if (connection) return;
    connection = openEngineWorker(createWorker);
    await connection.request(['uci'], { reply: 'uciok', within: startLimit, lateMessage: START_LATE });
  }

  async function search(job) {
    await connect();
    await connection.request(
      [`setoption name MultiPV value ${job.count}`, 'ucinewgame', 'isready'],
      { reply: 'readyok', within: startLimit, lateMessage: START_LATE },
    );
    if (hasEnded(job)) return;

    const game = new Chess(job.fen);
    const collector = createLineCollector(Math.min(job.count, game.moves().length), game.turn());
    const onLine = (text) => {
      const line = parseInfo(text, game.turn());
      if (!line) return;
      const batchIsComplete = collector.add(line);
      job.lines = collector.lines();
      if (batchIsComplete && !job.replaced) job.onUpdate(job.lines);
    };

    job.searching = true;
    try {
      await connection.request(
        [`position fen ${job.fen}`, `go movetime ${job.ms}`],
        { reply: 'bestmove', within: job.ms + replyLimit, lateMessage: SEARCH_LATE, onLine },
      );
    } finally {
      job.searching = false;
    }
    if (!hasEnded(job) && job.lines.length === 0) throw new EngineFailure(NO_MOVES);
  }

  async function searchWithRestart(job, restarts = 1) {
    try {
      await search(job);
    } catch (error) {
      disconnect();
      if (error.timedOut || hasEnded(job) || restarts === 0) throw error;
      await searchWithRestart(job, restarts - 1);
    }
  }

  async function run(job) {
    try {
      if (!hasEnded(job)) await searchWithRestart(job);
    } catch (error) {
      if (!hasEnded(job) && job.lines.length === 0) throw error;
    }
    if (job.replaced) throw new DOMException('A newer analysis replaced this one.', 'AbortError');
    return job.lines;
  }

  function end(job, how) {
    if (!job) return;
    job[how] = true;
    if (!job.searching) return;
    connection.send('stop');
    connection.limitWait(replyLimit);
  }

  return {
    analyze(fen, { ms = 3000, count = 3, onUpdate = () => {} } = {}) {
      const issue = problem(fen);
      if (issue) return Promise.reject(new Error(issue));
      end(latest, 'replaced');
      const job = { fen, ms, count, onUpdate, lines: [], searching: false, stopped: false, replaced: false };
      latest = job;
      const result = queue.then(() => run(job));
      queue = result.then(() => {}, () => {});
      return result;
    },
    stop: () => end(latest, 'stopped'),
    close() {
      if (latest) latest.replaced = true;
      disconnect();
    },
  };
}

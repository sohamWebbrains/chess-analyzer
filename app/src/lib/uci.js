const INFO = /^info depth (\d+) .*?\bmultipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*?\bpv (.+)$/;
const MATE_VALUE = 1_000_000;

const fromWhite = (value, turn) => (turn === 'w' ? value : 0 - value);

export function parseInfo(line, turn) {
  const match = INFO.exec(line.trim());
  if (!match) return null;
  const [, depth, rank, kind, value, moves] = match;
  const score = fromWhite(Number(value), turn);
  return {
    rank: Number(rank),
    moves: moves.split(/\s+/),
    cp: kind === 'cp' ? score : null,
    mate: kind === 'mate' ? score : null,
    depth: Number(depth),
  };
}

function strength({ cp, mate }, turn) {
  if (mate === null) return fromWhite(cp, turn);
  const distance = fromWhite(mate, turn);
  return distance > 0 ? MATE_VALUE - distance : -MATE_VALUE - distance;
}

export function createLineCollector(count, turn) {
  let settled = [];
  let batch = [];
  let lastRank = 0;

  const lines = () => {
    if (batch[0]?.rank !== 1) return settled.length ? settled : batch;
    const [best, ...others] = batch;
    const seen = new Set(batch.map(({ moves }) => moves[0]));
    const older = settled.filter(({ moves }) => !seen.has(moves[0])).slice(0, count - batch.length);
    const rest = [...others, ...older].sort((a, b) => strength(b, turn) - strength(a, turn));
    return [best, ...rest].map((line, index) => ({ ...line, rank: index + 1 }));
  };

  return {
    lines,
    add(line) {
      if (line.rank <= lastRank) {
        settled = lines();
        batch = [];
      }
      batch.push(line);
      lastRank = line.rank;
      return line.rank === count;
    },
  };
}

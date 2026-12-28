import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fromFen } from '../src/lib/position.js';

const toRow = (line) => line.split(',').map((value) => value.trim());

export function parseLabels(text) {
  const [header, ...rows] = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim()).map(toRow);
  return rows.map((values) => {
    const row = Object.fromEntries(header.map((name, index) => [name, values[index]]));
    const bottom = row.bottom || 'w';
    const { pieces, turn } = fromFen(row.fen, bottom);
    return { file: row.file, style: row.style || 'unknown', bottom, pieces: pieces.join(''), turn: row.fen.includes(' ') ? turn : null };
  });
}

export async function readAnswers(folder) {
  const labels = `${folder}/labels.csv`;
  if (existsSync(labels)) return parseLabels(await readFile(labels, 'utf8'));
  return JSON.parse(await readFile(`${folder}/answers.json`, 'utf8'));
}

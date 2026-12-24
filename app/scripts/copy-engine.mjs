import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const packageDir = new URL('../node_modules/stockfish/', import.meta.url);
const engineDir = new URL('../public/engine/', import.meta.url);

const files = [
  ['bin/stockfish-19-lite-single.js', 'stockfish-19-lite-single.js'],
  ['bin/stockfish-19-lite-single.wasm', 'stockfish-19-lite-single.wasm'],
  ['Copying.txt', 'COPYING.txt'],
];

await mkdir(engineDir, { recursive: true });
await Promise.all(files.map(([from, to]) => copyFile(new URL(from, packageDir), new URL(to, engineDir))));
console.log(`Copied ${files.length} engine files to ${fileURLToPath(engineDir)}`);

import { buffer } from 'node:stream/consumers';
import { findBoard, MIN_SCORE } from '../src/lib/findBoard.js';

const [width, height] = process.argv.slice(2).map(Number);
const board = findBoard({ data: await buffer(process.stdin), width, height });
console.log(JSON.stringify({ ...board, found: board.score >= MIN_SCORE }));

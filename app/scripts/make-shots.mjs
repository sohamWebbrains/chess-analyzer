import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { Chess } from 'chess.js';
import { shotPage } from './shotPage.mjs';

const { values: options } = parseArgs({
  options: {
    count: { type: 'string', default: '60' },
    seed: { type: 'string', default: '1' },
    out: { type: 'string', default: fileURLToPath(new URL('../tests/shots', import.meta.url)) },
    open: { type: 'boolean', default: false },
    styles: { type: 'string' },
  },
});

const LILA = new URL('../../training/lila/public/', import.meta.url);
const WORKERS = 5;
const LETTERS = [...'PNBRQKpnbrqk'];
const NOT_PIECES = ['disguised', 'horsey', 'letter', 'mono', 'shahi-ivory-brown', 'shapes'];
const UNFAMILIAR = [...NOT_PIECES, 'reillycraig', 'riohacha'];
const OPEN = ['cburnett', 'merida', 'chessnut', 'rhosgfx', 'fantasy', 'spatial', 'celtic', 'mpchess'];
const DEVICES = [
  { width: 1920, height: 1080, scale: 1 },
  { width: 1920, height: 1080, scale: 1 },
  { width: 1366, height: 768, scale: 1 },
  { width: 1536, height: 864, scale: 1.25 },
  { width: 1440, height: 900, scale: 2 },
  { width: 390, height: 844, scale: 3, isPhone: true },
  { width: 412, height: 915, scale: 2.625, isPhone: true },
  { width: 360, height: 800, scale: 2, isPhone: true },
];
const COLOURS = [
  ['#f0d9b5', '#b58863'], ['#ebecd0', '#739552'], ['#dee3e6', '#8ca2ad'], ['#ffffdd', '#86a666'],
  ['#e8ebef', '#7d8796'], ['#9f90b0', '#7d4a8d'], ['#ececec', '#b8b8b8'], ['#f3e4cf', '#c98f5a'],
].map(([light, dark]) => ({ light, dark }));
const ARROW_COLOURS = ['#003088', '#4a4a4a', '#15781b', '#882020', '#e68f00'];
const HIGHLIGHTS = ['rgba(155,199,0,.41)', 'rgba(255,255,51,.5)', 'rgba(0,150,255,.35)'];

function createRandom(seed) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (odds) => next() < odds,
    between: (low, high) => low + next() * (high - low),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

const toDataUrl = async (url, type) => `data:${type};base64,${(await readFile(url)).toString('base64')}`;

async function loadArt(style) {
  const files = await readdir(new URL(`piece/${style}/`, LILA));
  const entries = LETTERS.map(async (letter) => {
    const name = `${letter < 'a' ? 'w' : 'b'}${letter.toUpperCase()}`;
    const file = files.find((other) => other.startsWith(`${name}.`));
    return [letter, await toDataUrl(new URL(`piece/${style}/${file}`, LILA), file.endsWith('.webp') ? 'image/webp' : 'image/svg+xml')];
  });
  return Object.fromEntries(await Promise.all(entries));
}

function playRandomGame(random) {
  const game = new Chess();
  const length = Math.floor(random.between(2, 90));
  for (let ply = 0; ply < length && !game.isGameOver(); ply++) game.move(random.pick(game.moves()));
  if (game.isGameOver()) game.undo();
  return game;
}

function suggestArrows(game, inImage, random) {
  if (random.chance(0.5)) return [];
  return Array.from({ length: Math.floor(random.between(1, 5)) }, () => {
    const move = random.pick(game.moves({ verbose: true }));
    return { from: inImage(move.from), to: inImage(move.to), colour: random.pick(ARROW_COLOURS), width: random.between(0.09, 0.2), opacity: random.between(0.3, 0.8) };
  });
}

function describeShot(index, random, styles, textures) {
  const game = playRandomGame(random);
  const bottom = random.pick(['w', 'b']);
  const inImage = (square) => {
    const position = (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;
    return bottom === 'w' ? position : 63 - position;
  };
  const upright = game.board().flat().map((man) => (man ? (man.color === 'w' ? man.type.toUpperCase() : man.type) : '.'));
  const pieces = bottom === 'w' ? upright : upright.reverse();
  const last = game.history({ verbose: true }).at(-1);
  const device = random.pick(DEVICES);
  const margin = random.pick([0, 0, 8]);
  const room = Math.min(device.height - 170, device.width * 0.55);
  const style = styles[index % styles.length];
  return {
    ...device,
    style,
    familiar: !UNFAMILIAR.includes(style),
    margin,
    bottom,
    pieces,
    turn: game.turn(),
    history: game.history(),
    inCheck: game.inCheck(),
    highlighted: random.chance(0.8) ? [inImage(last.from), inImage(last.to)] : [],
    highlightColour: random.pick(HIGHLIGHTS),
    checkedSquare: game.inCheck() && random.chance(0.6) ? pieces.indexOf(game.turn() === 'w' ? 'K' : 'k') : null,
    boardSize: device.isPhone ? device.width - 2 * margin : random.between(0.7, 1) * room,
    colours: random.pick(COLOURS),
    texture: textures.length && random.chance(0.3) ? random.pick(textures) : null,
    coordinates: random.pick(['left', 'right', 'none']),
    pieceScale: random.between(88, 100),
    isDark: random.chance(0.5),
    arrows: suggestArrows(game, inImage, createRandom(Number(options.seed) * 1000 + index)),
    file: `${String(index).padStart(3, '0')}-${style}.${random.chance(0.2) ? 'jpg' : 'png'}`,
  };
}

async function capture(browser, shot, art) {
  const context = await browser.newContext({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: shot.scale });
  const page = await context.newPage();
  await page.setContent(shotPage(shot, art));
  const box = await page.locator('#board').boundingBox();
  const jpeg = shot.file.endsWith('.jpg') ? { type: 'jpeg', quality: 80 } : {};
  await page.screenshot({ path: `${options.out}/${shot.file}`, ...jpeg });
  await context.close();
  return {
    file: shot.file,
    style: shot.style,
    familiar: shot.familiar,
    pieces: shot.pieces.join(''),
    bottom: shot.bottom,
    turn: shot.turn,
    showsTurn: shot.highlighted.length === 2 || shot.inCheck,
    box: { x: box.x * shot.scale, y: box.y * shot.scale, size: box.width * shot.scale },
    width: Math.round(shot.width * shot.scale),
    height: Math.round(shot.height * shot.scale),
  };
}

const random = createRandom(Number(options.seed));
const allStyles = (await readdir(new URL('piece/', LILA))).filter((name) => !NOT_PIECES.includes(name));
const styles = options.styles?.split(',') ?? (options.open ? OPEN : allStyles);
const boardFiles = options.open ? [] : (await readdir(new URL('images/board/', LILA)))
  .filter((name) => /^[a-z0-9-]+\.(jpg|png)$/.test(name) && !name.startsWith('horsey'));
const textures = await Promise.all(boardFiles.map((name) => toDataUrl(new URL(`images/board/${name}`, LILA), name.endsWith('png') ? 'image/png' : 'image/jpeg')));
const shots = Array.from({ length: Number(options.count) }, (_, index) => describeShot(index, random, styles, textures));

await mkdir(options.out, { recursive: true });
const browser = await chromium.launch();
const answers = [];
const waiting = [...shots.keys()];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (waiting.length) {
    const index = waiting.shift();
    answers[index] = await capture(browser, shots[index], await loadArt(shots[index].style));
  }
}));
await browser.close();
await writeFile(`${options.out}/answers.json`, `${JSON.stringify(answers, null, 2)}\n`);
console.log(`Made ${answers.length} screenshots in ${options.out}`);

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from '@playwright/test';
import { createServer } from 'vite';
import { UNSURE_BELOW } from '../src/lib/boardPosition.js';
import { readAnswers } from './readAnswers.mjs';

const folder = process.argv[2] ?? fileURLToPath(new URL('../tests/shots', import.meta.url));
const PAGES = Number(process.env.PAGES ?? 4);
const BROWSERS = { chromium, firefox, webkit };
const TIMED = 8;
const answers = await readAnswers(folder);

async function readInPage(page, { file }) {
  const content = (await readFile(`${folder}/${file}`)).toString('base64');
  return page.evaluate(async (encoded) => {
    const { createVision } = await import('/src/lib/vision.js');
    globalThis.vision ??= createVision();
    const image = new Blob([Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0))]);
    const start = performance.now();
    const reading = await globalThis.vision.read(image).catch((error) => ({ problem: error.message }));
    return { ...reading, time: performance.now() - start };
  }, content);
}

const largestShift = (found, real) => Math.max(...['x', 'y'].flatMap((axis) => [
  Math.abs(found[axis] - real[axis]),
  Math.abs(found[axis] + found.size - real[axis] - real.size),
]));

const boxError = (found, real) => (real ? largestShift(found, real) : null);

function judge(answer, reading) {
  if (reading.problem) return { ...answer, problem: reading.problem, wrong: 64, error: Infinity, located: false };
  const error = boxError(reading.box, answer.box);
  return {
    ...answer,
    error,
    located: error === null || error < answer.box.size / 8 * 0.12,
    wrong: reading.squares.filter(({ piece }, square) => piece !== answer.pieces[square]).length,
    sideRight: reading.bottom === answer.bottom,
    turnFound: answer.turn && reading.turn,
    unmarked: reading.squares.filter(({ piece, confidence }, square) => piece !== answer.pieces[square] && confidence >= UNSURE_BELOW).length,
  };
}

const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const share = (list, test) => `${list.filter(test).length} of ${list.length}`;

const server = await createServer({ logLevel: 'error', server: { port: Number(process.env.PORT ?? 4198) } });
await server.listen();
const browser = await BROWSERS[process.env.BROWSER ?? 'chromium'].launch();
const openPage = async () => {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  return page;
};

const results = [];
const waiting = [...answers.keys()];
const pages = await Promise.all(Array.from({ length: PAGES }, openPage));
await Promise.all(pages.map(async (page) => {
  while (waiting.length) {
    const index = waiting.shift();
    results[index] = judge(answers[index], await readInPage(page, answers[index]));
  }
}));

const times = [];
for (const answer of answers.filter(({ width, height }) => width === 1920 && height === 1080).slice(0, TIMED)) {
  times.push((await readInPage(pages[0], answer)).time);
}
await browser.close();
await server.close();

const exact = ({ wrong }) => wrong === 0;
const report = (label, text) => console.log(`${`${label}:`.padEnd(24)}${text}`);
const measured = results.filter(({ located, error }) => located && error !== null);
const guessed = results.filter(({ turnFound }) => turnFound);
const showing = results.filter(({ showsTurn }) => showsTurn);

report('Board located', `${share(results, ({ located }) => located)}${measured.length ? `, at most ${Math.max(...measured.map(({ error }) => error)).toFixed(1)} px off` : ''}`);
report('Read fully right', `${share(results, exact)} (${(100 * results.filter(exact).length / results.length).toFixed(1)}%)`);
if (results.some(({ familiar }) => familiar !== undefined)) {
  report('Styles it has learnt', share(results.filter(({ familiar }) => familiar), exact));
  report('Styles new to it', share(results.filter(({ familiar }) => !familiar), exact));
} else {
  [...new Set(results.map(({ style }) => style))].sort().forEach((style) => report(`  ${style}`, share(results.filter((result) => result.style === style), exact)));
}
report('Wrong but not marked', `${results.reduce((sum, { unmarked = 0 }) => sum + unmarked, 0)} squares`);
report('Side at the bottom', `${share(results, ({ sideRight }) => sideRight)} right`);
report('Side to move', `${share(guessed, ({ turn, turnFound }) => turn === turnFound)} guesses right${showing.length ? `, found in ${share(showing, ({ turnFound }) => turnFound)} that show it` : ''}`);
if (times.length) report('Time for 1920x1080', `${Math.round(middle(times))} ms typical, ${Math.round(Math.max(...times))} ms slowest`);

const isFlawed = (result) => !result.located || result.wrong || !result.sideRight || (result.turnFound && result.turnFound !== result.turn);
const describe = ({ wrong, error, sideRight, turnFound, turn }) => [
  `${wrong} wrong squares`,
  error === null ? null : `${error.toFixed(1)} px off`,
  `bottom ${sideRight ? 'right' : 'wrong'}`,
  `turn ${turnFound} (really ${turn})`,
].filter(Boolean).join(', ');
results.filter(isFlawed).forEach((result) => console.log(`  ${result.file}: ${result.problem ?? describe(result)}`));

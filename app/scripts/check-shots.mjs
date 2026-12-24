import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const folder = process.argv[2] ?? fileURLToPath(new URL('../tests/shots', import.meta.url));
const PAGES = 4;
const TIMED = 8;
const answers = JSON.parse(await readFile(`${folder}/answers.json`, 'utf8'));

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

const boxError = (found, real) => Math.max(...['x', 'y'].flatMap((axis) => [
  Math.abs(found[axis] - real[axis]),
  Math.abs(found[axis] + found.size - real[axis] - real.size),
]));

function judge(answer, reading) {
  if (reading.problem) return { ...answer, problem: reading.problem, wrong: 64, error: Infinity, located: false };
  const error = boxError(reading.box, answer.box);
  return {
    ...answer,
    error,
    located: error < answer.box.size / 8 * 0.12,
    wrong: reading.squares.filter(({ piece }, square) => piece !== answer.pieces[square]).length,
    sideRight: reading.bottom === answer.bottom,
    turnFound: reading.turn,
  };
}

const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const share = (list, test) => `${list.filter(test).length} of ${list.length}`;

const server = await createServer({ logLevel: 'error', server: { port: Number(process.env.PORT ?? 4198) } });
await server.listen();
const browser = await chromium.launch();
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

const located = results.filter((result) => result.located);
const guessed = results.filter(({ turnFound }) => turnFound);
console.log(`Board located:       ${share(results, (result) => result.located)}, at most ${Math.max(...located.map(({ error }) => error)).toFixed(1)} px off`);
console.log(`Familiar styles:     ${share(results.filter(({ familiar }) => familiar), ({ wrong }) => wrong === 0)} exact`);
console.log(`Unfamiliar styles:   ${share(results.filter(({ familiar }) => !familiar), ({ wrong }) => wrong === 0)} exact`);
console.log(`Side at the bottom:  ${share(results, ({ sideRight }) => sideRight)} right`);
console.log(`Side to move:        ${share(guessed, ({ turn, turnFound }) => turn === turnFound)} guesses right, found in ${share(results.filter(({ showsTurn }) => showsTurn), ({ turnFound }) => turnFound)} that show it`);
if (times.length) console.log(`Time for 1920x1080:  ${Math.round(middle(times))} ms typical, ${Math.round(Math.max(...times))} ms slowest`);
results.filter((result) => !result.located || result.wrong || !result.sideRight || (result.turnFound && result.turnFound !== result.turn))
  .forEach((result) => console.log(`  ${result.file}: ${result.problem ?? `${result.wrong} wrong squares, ${result.error.toFixed(1)} px off, bottom ${result.sideRight ? 'right' : 'wrong'}, turn ${result.turnFound} (really ${result.turn})`}`));

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fixtures = fileURLToPath(new URL('../fixtures/', import.meta.url));

export const MATE_IN_ONE = `${fixtures}mate-in-one.png`;
export const MATE_IN_ONE_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1';
export const shots = JSON.parse(readFileSync(`${fixtures}shots/answers.json`, 'utf8'));
export const shotPath = ({ file }) => `${fixtures}shots/${file}`;

export const SLOW = { timeout: 20_000 };

export const openPicture = (page, file) => page.getByLabel('Screenshot').setInputFiles(file);
export const board = (page) => page.getByRole('region', { name: 'Board', exact: true });
export const status = (page) => page.locator('.status');
export const fen = (page) => page.locator('#fen');
export const side = (page, group, name) => page.getByRole('group', { name: group }).getByRole('radio', { name });
export const square = (page, name) => page.locator(`[data-square="${name}"]`);
export const piece = (page, name) => page.getByRole('group', { name: 'Pieces' }).getByRole('button', { name });
export const button = (page, name) => page.getByRole('button', { name, exact: true });

export const lines = (page) => page.getByRole('list', { name: 'Top moves' }).getByRole('listitem');

export async function analyzeFen(page, text, seconds = '1 s') {
  await loadFen(page, text);
  await side(page, 'Think time', seconds).check();
  await button(page, 'Best move').click();
}

export async function loadFen(page, text) {
  await page.getByLabel('Or a FEN').fill(text);
  await button(page, 'Load').click();
}

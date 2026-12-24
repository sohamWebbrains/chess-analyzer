import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { possibleCastling, toFen } from '../../src/lib/position.js';

const folder = fileURLToPath(new URL('../fixtures/shots/', import.meta.url));
const shots = JSON.parse(readFileSync(`${folder}answers.json`, 'utf8'));
const choose = (page, file) => page.getByLabel('Screenshot').setInputFiles(file);

test.beforeEach(({ page }) => page.goto('/'));

for (const shot of shots.filter(({ familiar }) => familiar)) {
  test(`reads ${shot.file} at ${shot.width}x${shot.height}`, async ({ page }) => {
    await choose(page, `${folder}${shot.file}`);

    await expect(page.locator('#msg')).toContainText('Board read', { timeout: 20_000 });
    const pieces = [...shot.pieces];
    const turn = shot.showsTurn ? shot.turn : '';
    const castling = possibleCastling(pieces, shot.bottom);
    await expect(page.locator('#fen')).toHaveText(toFen(pieces, { bottom: shot.bottom, turn: turn || 'w', castling }));
    await expect(page.getByLabel('At the bottom')).toHaveValue(shot.bottom);
    await expect(page.getByLabel('To move')).toHaveValue(turn);
    await expect(page.getByRole('button', { name: 'Best move' })).toBeEnabled({ enabled: shot.showsTurn });
  });
}

test('explains a file that is not an image', async ({ page }) => {
  await choose(page, { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });

  await expect(page.locator('#msg')).toHaveText('That file is not an image this app can open. Use a PNG, JPG or WebP screenshot.');
});

test('explains a picture without a board, then reads the next one', async ({ page }) => {
  await choose(page, { name: 'page.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await expect(page.locator('#msg')).toContainText('No board found', { timeout: 20_000 });

  await choose(page, `${folder}${shots[0].file}`);
  await expect(page.locator('#msg')).toContainText('Board read', { timeout: 20_000 });
});

test('forgets the side to move of the previous screenshot', async ({ page }) => {
  await choose(page, `${folder}${shots.find(({ familiar, showsTurn }) => familiar && showsTurn).file}`);
  await expect(page.getByLabel('To move')).not.toHaveValue('', { timeout: 20_000 });

  await choose(page, `${folder}${shots.find(({ familiar, showsTurn }) => familiar && !showsTurn).file}`);
  await expect(page.locator('#msg')).toContainText('choose who is to move', { timeout: 20_000 });
  await expect(page.getByLabel('To move')).toHaveValue('');
});

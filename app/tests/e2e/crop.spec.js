import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { possibleCastling, toFen } from '../../src/lib/position.js';
import { board, button, fen, openPicture, shotPath, shots, SLOW, status } from './screen.js';

const [shot] = shots;

async function drawSquare(page, { x, y, size }) {
  const area = await page.getByAltText('The picture you opened').boundingBox();
  const scale = area.width / shot.width;
  await page.mouse.move(area.x + x * scale, area.y + y * scale);
  await page.mouse.down();
  await page.mouse.move(area.x + (x + size / 2) * scale, area.y + (y + size / 2) * scale);
  await page.mouse.move(area.x + (x + size) * scale, area.y + (y + size) * scale);
  await page.mouse.up();
}

const faint = (page, file) => page.evaluate(async (encoded) => {
  const bytes = Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d');
  context.drawImage(picture, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  pixels.data.forEach((value, index) => {
    if (index % 4 !== 3) pixels.data[index] = 128 + (value - 128) * 0.1;
  });
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png').split(',')[1];
}, file.toString('base64'));

test('reads a board by hand when none is found', async ({ page }) => {
  await page.goto('./');
  const buffer = Buffer.from(await faint(page, await readFile(shotPath(shot))), 'base64');
  await openPicture(page, { name: 'faint.png', mimeType: 'image/png', buffer });
  await expect(status(page)).toContainText('No board found. Drag a square', SLOW);
  await expect(button(page, 'Read this square')).toBeDisabled();
  await expect(button(page, 'Cancel')).toBeHidden();

  await drawSquare(page, { x: shot.box.x - 20, y: shot.box.y - 15, size: shot.box.size + 40 });
  await button(page, 'Read this square').click();
  await expect(board(page)).toBeVisible(SLOW);
  await expect(page.getByAltText('The board in your picture')).toBeVisible();
});

test('reads the same board again from a rough square', async ({ page }) => {
  await page.goto('./');
  await openPicture(page, shotPath(shot));
  await expect(status(page)).toContainText('Board read', SLOW);

  await button(page, 'Wrong area? Select the board').click();
  await button(page, 'Cancel').click();
  await button(page, 'Wrong area? Select the board').click();
  await drawSquare(page, { x: 20, y: 200, size: 300 });
  await drawSquare(page, { x: shot.box.x - 30, y: shot.box.y - 20, size: shot.box.size + 45 });
  await button(page, 'Read this square').click();

  await expect(status(page)).toContainText('Board read', SLOW);
  const pieces = [...shot.pieces];
  await expect(fen(page)).toHaveText(toFen(pieces, { bottom: shot.bottom, turn: shot.turn, castling: possibleCastling(pieces, shot.bottom) }));
});

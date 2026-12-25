import { expect, test } from '@playwright/test';
import { board, button, fen, loadFen, MATE_IN_ONE_FEN, openPicture, piece, shotPath, shots, side, SLOW, square, status } from './screen.js';
import { pieceName } from '../../src/lib/pieceNames.js';
import { fromFen, toFen } from '../../src/lib/position.js';
import { squareName } from '../../src/lib/squares.js';

test.beforeEach(({ page }) => page.goto('/'));

for (const shot of shots.filter(({ familiar }) => !familiar)) {
  test(`misread squares of ${shot.file} are fixed in two taps each`, async ({ page }) => {
    await openPicture(page, shotPath(shot));
    await expect(board(page)).toBeVisible(SLOW);
    await side(page, 'At the bottom', shot.bottom === 'w' ? 'White' : 'Black').check();
    await side(page, 'To move', shot.turn === 'w' ? 'White' : 'Black').check();

    const read = fromFen(await fen(page).textContent(), shot.bottom).pieces;
    for (const index of read.keys()) {
      if (read[index] === shot.pieces[index]) continue;
      await square(page, squareName(index, shot.bottom)).click();
      await piece(page, pieceName(shot.pieces[index])).click();
    }
    const pieces = [...shot.pieces];
    const [placement, turn] = toFen(pieces, shot).split(' ');
    await expect(fen(page)).toContainText(`${placement} ${turn} `);
    await expect(button(page, 'Best move')).toBeEnabled();
  });
}

test('fixes a square in two taps, with undo and clear', async ({ page }) => {
  await loadFen(page, MATE_IN_ONE_FEN);
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);

  await square(page, 'e5').click();
  await piece(page, 'Black knight').click();
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN.replace('4p2Q', '4n2Q'));

  await piece(page, 'Empty square').click();
  await square(page, 'h5').click();
  await square(page, 'c4').click();
  await expect(fen(page)).toHaveText('r1bqkb1r/pppp1ppp/2n2n2/4n3/4P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1');

  for (let step = 0; step < 3; step++) await button(page, 'Undo').click();
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);
  await expect(button(page, 'Undo')).toBeDisabled();

  await button(page, 'Clear board').click();
  await expect(status(page)).toHaveText('White has no king. Add it to the board.');
  await expect(button(page, 'Best move')).toBeDisabled();
});

test('sets castling, en passant and the side at the bottom', async ({ page }) => {
  await loadFen(page, 'r3k2r/8/8/3Pp3/8/8/8/R3K2R w KQkq - 0 1');
  await page.getByLabel('White O-O', { exact: true }).uncheck();
  await side(page, 'Did a pawn just move two squares?', 'Yes, e7 to e5').check();
  await side(page, 'At the bottom', 'Black').check();
  await expect(fen(page)).toHaveText('r3k2r/8/8/3Pp3/8/8/8/R3K2R w Qkq e6 0 1');
  const [a1, h8] = await Promise.all(['a1', 'h8'].map((name) => square(page, name).boundingBox()));
  expect(a1.y).toBeLessThan(h8.y);
  expect(a1.x).toBeGreaterThan(h8.x);
});

test('a wrong FEN is explained and keeps the board', async ({ page }) => {
  await loadFen(page, MATE_IN_ONE_FEN);
  await loadFen(page, '8/8/9/8/8/8/8/8 w - - 0 1');
  await expect(page.getByRole('alert')).toContainText('Row 3 of the FEN is wrong.');
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);
});

test('takes a FEN or a picture from the clipboard', async ({ page }) => {
  const paste = (text) => page.evaluate((copied) => {
    const clipboardData = new DataTransfer();
    if (copied) clipboardData.setData('text', copied);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }));
  }, text);
  await paste('');
  await expect(page.getByRole('alert')).toContainText('Copy a screenshot, then paste again.');
  await paste(MATE_IN_ONE_FEN);
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);
  await expect(page.getByRole('alert')).toBeHidden();

  await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(['not a picture'], 'pasted.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }));
  });
  await expect(status(page)).toContainText('That file is not an image', SLOW);
});

test('takes a dropped picture and explains a drop without one', async ({ page }) => {
  const drop = async (name) => page.dispatchEvent('body', 'drop', {
    dataTransfer: await page.evaluateHandle((fileName) => {
      const transfer = new DataTransfer();
      if (fileName) transfer.items.add(new File(['not a picture'], fileName, { type: 'image/png' }));
      return transfer;
    }, name),
  });
  await drop('');
  await expect(page.getByRole('alert')).toContainText('Save the picture first');
  await drop('dropped.png');
  await expect(status(page)).toContainText('That file is not an image', SLOW);
  await expect(page.getByRole('alert')).toBeHidden();
});

test('copies the FEN', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await loadFen(page, MATE_IN_ONE_FEN);
  await button(page, 'Copy FEN').click();
  await expect(page.getByText('Copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(MATE_IN_ONE_FEN);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('fits the screen and edits by touch', async ({ page }) => {
    await openPicture(page, shotPath(shots[0]));
    await expect(status(page)).toContainText('Board read', SLOW);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    const before = await fen(page).textContent();
    await square(page, 'e4').tap();
    await piece(page, 'White queen').tap();
    await expect(fen(page)).not.toHaveText(before);
    await button(page, 'Undo').tap();
    await expect(fen(page)).toHaveText(before);
  });
});

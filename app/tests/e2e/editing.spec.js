import { expect, test } from '@playwright/test';
import { board, button, fen, loadFen, MATE_IN_ONE_FEN, openPicture, piece, shotPath, shots, side, SLOW, square, status } from './screen.js';
import { pieceName } from '../../src/lib/pieceNames.js';
import { fromFen, toFen } from '../../src/lib/position.js';
import { squareName } from '../../src/lib/squares.js';

test.beforeEach(({ page }) => page.goto('./'));

for (const shot of shots.filter(({ familiar }) => !familiar)) {
  test(`misread squares of ${shot.file} are fixed in two taps each`, async ({ page }) => {
    await openPicture(page, shotPath(shot));
    await expect(board(page)).toBeVisible(SLOW);
    await side(page, 'At the bottom', shot.bottom === 'w' ? 'White' : 'Black').check();
    await side(page, 'To move', shot.turn === 'w' ? 'White' : 'Black').check();

    const read = fromFen(await fen(page).textContent(), shot.bottom).pieces;
    const misread = [...read.keys()].filter((index) => read[index] !== shot.pieces[index]);
    expect(misread.length).toBeGreaterThan(0);
    for (const index of misread) {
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
  const paste = ({ text, picture }) => page.evaluate(([copied, name]) => {
    const clipboardData = new DataTransfer();
    if (copied) clipboardData.setData('text', copied);
    if (name) clipboardData.items.add(new File(['not a picture'], name, { type: 'image/png' }));
    const event = new Event('paste', { cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    window.dispatchEvent(event);
  }, [text, picture]);

  await paste({});
  await expect(page.getByRole('alert')).toContainText('Copy a screenshot, then paste again.');
  await paste({ text: MATE_IN_ONE_FEN });
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);
  await expect(page.getByRole('alert')).toBeHidden();

  await paste({ picture: 'pasted.png' });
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

test('copies the FEN', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await loadFen(page, MATE_IN_ONE_FEN);
  await button(page, 'Copy FEN').click();
  await expect(page.getByText('Copied.')).toBeVisible();
  await page.getByLabel('Or a FEN').press('ControlOrMeta+v');
  await expect(page.getByLabel('Or a FEN')).toHaveValue(MATE_IN_ONE_FEN);
});

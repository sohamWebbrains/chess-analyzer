import { expect, test } from '@playwright/test';
import { analyzeFen, button, fen, lines, MATE_IN_ONE, MATE_IN_ONE_FEN, openPicture, side, SLOW, status } from './screen.js';

test('goes from a screenshot to the best move', async ({ page }) => {
  await page.goto('./');
  await openPicture(page, MATE_IN_ONE);
  await expect(status(page)).toContainText('Board read', SLOW);
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);

  await side(page, 'Think time', '1 s').check();
  await side(page, 'To move', 'White').check();
  await button(page, 'Best move').click();
  await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);

  await side(page, 'To move', 'Black').check();
  await button(page, 'Best move').click();
  await expect(status(page)).toContainText('Best move: ', SLOW);
  await expect(status(page)).not.toContainText('Qxf7#');
});

test('never shows the move of a position that was changed during the search', async ({ page }) => {
  await page.goto('./');
  await analyzeFen(page, MATE_IN_ONE_FEN, '3 s');
  await expect(status(page)).toHaveText('Thinking…');
  await expect(lines(page)).toHaveCount(3, SLOW);

  await side(page, 'To move', 'Black').check();
  await expect(status(page)).toHaveText('Check the board, then press Best move.');
  await page.waitForTimeout(4000);
  await expect(status(page)).toHaveText('Check the board, then press Best move.');
  await expect(lines(page)).toHaveCount(0);
});

import { expect, test } from '@playwright/test';
import { analyzeFen, board, button, fen, lines, loadFen, MATE_IN_ONE_FEN, openPicture, shotPath, shots, side, SLOW, status } from './screen.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const cell = (page, name) => page.getByRole('group', { name: 'Squares.' }).getByRole('button', { name });

async function press(page, ...keys) {
  for (const key of keys) await page.keyboard.press(key);
}

test.beforeEach(({ page }) => page.goto('./'));

test('the board is one tab stop and names its squares', async ({ page }) => {
  await loadFen(page, START);
  await side(page, 'Tap the board to', 'Play moves').check();
  await expect(cell(page, 'e1, White king')).toHaveCount(1);
  await expect(cell(page, 'e4, Empty square')).toHaveCount(1);
  await expect(board(page).locator('.squares [tabindex="0"]')).toHaveCount(1);
});

test('edits the board', async ({ page }) => {
  await page.getByLabel('Or a FEN').fill(START);
  await press(page, 'Enter');
  await cell(page, 'a8, Black rook').focus();
  await press(page, 'ArrowDown', 'ArrowDown', 'Shift+N', 'ArrowRight', 'q', 'ArrowUp', 'Delete');
  await expect(fen(page)).toHaveText('rnbqkbnr/p1pppppp/Nq6/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  await press(page, 'ArrowLeft', 'Enter');
  await expect(cell(page, 'a7, Black pawn, chosen')).toBeFocused();
  await press(page, 'Escape', 'Control+b');
  await expect(cell(page, 'a7, Black pawn')).toBeFocused();
  await expect(page.getByText('To fix a square, tap it')).toBeVisible();
});

test('plays a move and follows a line', async ({ page }) => {
  await loadFen(page, START);
  await side(page, 'Think time', '1 s').check();
  await side(page, 'Tap the board to', 'Play moves').check();
  await cell(page, 'e2, White pawn').focus();
  await press(page, 'Enter', 'ArrowUp');
  await expect(cell(page, 'e3, Empty square, can go here')).toBeFocused();
  await press(page, 'ArrowUp', 'Enter');
  await expect(fen(page)).toHaveText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  await expect(status(page)).toContainText('Best move', SLOW);

  await lines(page).first().getByRole('button').first().focus();
  await press(page, 'Enter', 'ArrowRight', 'ArrowRight');
  await expect(page.getByText('Suggested line, move 3 of')).toBeVisible();
  await press(page, 'ArrowLeft');
  await expect(page.getByText('Suggested line, move 2 of')).toBeVisible();
  await press(page, 'Escape');
  await expect(page.getByText('Black to move.')).toBeVisible();
});

test('leaving a line by its button keeps the focus at the board', async ({ page }) => {
  await analyzeFen(page, MATE_IN_ONE_FEN);
  await expect(status(page)).toContainText('Best move', SLOW);
  await lines(page).nth(1).getByRole('button').first().click();
  await button(page, 'Close line').focus();
  await press(page, 'Enter');
  await expect(board(page)).toBeFocused();
});

test('selects the board area', async ({ page }) => {
  const [shot] = shots;
  await openPicture(page, shotPath(shot));
  await expect(status(page)).toContainText('Board read', SLOW);
  const before = await fen(page).textContent();
  await button(page, 'Wrong area? Select the board').click();
  await page.getByRole('group', { name: 'Square around the board.' }).focus();
  await press(page, 'ArrowRight', 'ArrowDown', '+');
  await button(page, 'Read this square').focus();
  await press(page, 'Enter');
  await expect(status(page)).toContainText('Board read', SLOW);
  await expect(fen(page)).toHaveText(before);
});

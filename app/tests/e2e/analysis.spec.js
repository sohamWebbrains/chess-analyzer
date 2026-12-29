import { expect, test } from '@playwright/test';
import { analyzeFen, board, button, fen, lines, loadFen, MATE_IN_ONE_FEN, piece, side, SLOW, square, status } from './screen.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PROMOTING = '7k/4P3/8/8/8/8/8/4K3 w - - 0 1';

const drag = (page, from, to) => square(page, from).locator('[data-piece]').dragTo(square(page, to), { steps: 6 });
const evaluation = (page) => page.locator('.eval-bar');

test.beforeEach(({ page }) => page.goto('./'));

test('shows three scored moves, the evaluation bar and arrows', async ({ page }) => {
  await expect(board(page)).toBeHidden();
  await loadFen(page, MATE_IN_ONE_FEN);
  await expect(evaluation(page)).toHaveAttribute('aria-label', 'No evaluation yet');

  await analyzeFen(page, MATE_IN_ONE_FEN);
  await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);
  await expect(lines(page)).toHaveCount(3);
  await expect(lines(page).first()).toContainText('White mates in 1');
  await expect(lines(page).first()).toContainText('1. Qxf7#');
  await expect(page.getByText(/^Depth \d+\./)).toBeVisible();
  await expect(evaluation(page)).toHaveAttribute('aria-label', 'Evaluation: White mates in 1');
  await expect(board(page).locator('marker')).toHaveCount(3);
  await expect(button(page, 'Analyze again')).toBeEnabled();
});

test('steps through a suggested line and back', async ({ page }) => {
  await analyzeFen(page, START);
  await expect(status(page)).toContainText('Best move', SLOW);
  const moves = lines(page).nth(1).getByRole('button');

  await moves.nth(1).click();
  await expect(moves.nth(1)).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText('Suggested line, move 2 of')).toBeVisible();
  await button(page, 'Previous').click();
  await button(page, 'Previous').click();
  await expect(button(page, 'Previous')).toBeDisabled();
  await button(page, 'Next').click();
  await expect(page.getByText('Suggested line, move 1 of')).toBeVisible();
  await expect(fen(page)).toHaveText(START);

  await button(page, 'Close line').click();
  await expect(piece(page, 'White queen')).toBeVisible();
  await expect(lines(page)).toHaveCount(3);
});

test('Stop ends a long search and keeps its moves', async ({ page }) => {
  await analyzeFen(page, START, '10 s');
  await expect(lines(page)).toHaveCount(3, SLOW);
  await expect(side(page, 'Think time', '1 s')).toBeDisabled();
  await button(page, 'Stop').click();
  await expect(status(page)).toContainText('Best move', { timeout: 4000 });
  await expect(lines(page)).toHaveCount(3);

  await side(page, 'Think time', '1 s').check();
  await button(page, 'Analyze again').click();
  await expect(status(page)).toHaveText('Thinking…');
  await expect(status(page)).toContainText('Best move', SLOW);
});

test('a double click on Best move does not stop the search', async ({ page }) => {
  await loadFen(page, START);
  await side(page, 'Think time', '1 s').check();
  await button(page, 'Best move').dblclick();
  await expect(status(page)).toHaveText('Thinking…');
  await expect(status(page)).toContainText('Best move: ', SLOW);
});

test('plays moves by tapping and dragging, and analyses each new position', async ({ page }) => {
  await loadFen(page, START);
  await side(page, 'Think time', '1 s').check();
  await side(page, 'Tap the board to', 'Play moves').check();

  await square(page, 'e7').click();
  await expect(page.getByText('White to move. Tap a piece')).toBeVisible();
  await square(page, 'e2').click();
  await square(page, 'e4').click();
  await expect(fen(page)).toHaveText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  await expect(status(page)).toContainText('Best move', SLOW);
  await expect(lines(page).first()).toContainText('1… ');

  await drag(page, 'c7', 'c5');
  await expect(fen(page)).toHaveText('rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');
  await drag(page, 'd1', 'd5');
  await expect(fen(page)).toHaveText('rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');

  await button(page, 'Undo').click();
  await button(page, 'Undo').click();
  await expect(fen(page)).toHaveText(START);
  await expect(lines(page)).toHaveCount(0);
});

test('a quick drag plays to the square where the piece was released', async ({ page }) => {
  await loadFen(page, START);
  await side(page, 'Tap the board to', 'Play moves').check();
  await page.evaluate(() => {
    const middle = (name) => {
      const { x, y, width, height } = document.querySelector(`[data-square="${name}"]`).getBoundingClientRect();
      return { clientX: x + width / 2, clientY: y + height / 2 };
    };
    const send = (type, name, target = document) => target.dispatchEvent(new PointerEvent(type, {
      ...middle(name), bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, button: 0, buttons: 1,
    }));
    const frame = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 100)); });
    return (async () => {
      send('pointerdown', 'e2', document.querySelector('[data-square="e2"] [data-piece]'));
      await frame();
      send('pointermove', 'e3');
      await frame();
      send('pointermove', 'e3');
      await frame();
      send('pointermove', 'e4');
      send('pointerup', 'e4');
    })();
  });
  await expect(fen(page)).toHaveText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
});

test('asks which piece a pawn becomes', async ({ page }) => {
  await loadFen(page, PROMOTING);
  await side(page, 'Think time', '1 s').check();
  await side(page, 'Tap the board to', 'Play moves').check();
  await square(page, 'e7').click();
  await square(page, 'e8').click();
  await expect(fen(page)).toHaveText(PROMOTING);

  await page.getByRole('group', { name: 'Promote to' }).getByRole('button', { name: 'White rook' }).click();
  await expect(fen(page)).toHaveText('4R2k/8/8/8/8/8/8/4K3 b - - 0 1');
  await expect(page.getByRole('group', { name: 'Promote to' })).toBeHidden();
  await expect(status(page)).toContainText('Best move', SLOW);
});

test('playing mate ends the game instead of analysing', async ({ page }) => {
  await loadFen(page, MATE_IN_ONE_FEN);
  await side(page, 'Tap the board to', 'Play moves').check();
  await square(page, 'h5').click();
  await square(page, 'f7').click();
  await expect(status(page)).toContainText('This is already checkmate. White has won.');
  await expect(page.getByText('No move can be played in this position.')).toBeVisible();
  await expect(button(page, 'Best move')).toBeDisabled();
});

test('turning the board around keeps the analysis', async ({ page }) => {
  await analyzeFen(page, START);
  await expect(status(page)).toContainText('Best move', SLOW);
  await side(page, 'At the bottom', 'Black').check();
  await expect(status(page)).toContainText('Best move');
  await expect(lines(page)).toHaveCount(3);
  await expect(evaluation(page)).toHaveClass(/white-above/);
});

import { expect, test } from '@playwright/test';
import { button, fen, lines, loadFen, openPicture, piece, shotPath, shots, side, SLOW, square, status } from './screen.js';

const WIDTH = 360;
const SMALLEST_TAP = 44;

test.use({ viewport: { width: WIDTH, height: 740 }, hasTouch: true });

async function checkLayout(page, screen) {
  const problems = await page.evaluate(([width, smallest]) => {
    const isSmall = (element) => {
      const { width: wide, height: tall } = element.getBoundingClientRect();
      return wide > 0 && (wide < smallest || tall < smallest);
    };
    const targets = [...document.querySelectorAll('button, summary, fieldset label, .picker label')].filter((element) => !element.closest('.square-grid'));
    const small = targets.filter(isSmall).map((element) => `small: ${element.textContent || element.ariaLabel}`);
    return document.documentElement.scrollWidth > width ? ['wider than the screen', ...small] : small;
  }, [WIDTH, SMALLEST_TAP]);
  expect(problems.map((problem) => `${screen}: ${problem}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await checkLayout(page, 'empty');
  await openPicture(page, shotPath(shots[0]));
  await expect(status(page)).toContainText('Board read', SLOW);
});

test('every screen fits and has large tap targets', async ({ page }) => {
  await checkLayout(page, 'review');
  await button(page, 'Wrong area? Select the board').tap();
  await checkLayout(page, 'crop');
  await button(page, 'Cancel').tap();
  await side(page, 'Think time', '1 s').check();
  await button(page, 'Best move').tap();
  await expect(status(page)).toContainText('Best move: ', SLOW);
  await checkLayout(page, 'done');
  await lines(page).first().getByRole('button').nth(1).tap();
  await checkLayout(page, 'line');
});

for (const letterSpacing of ['normal', '1px']) {
  test(`Best move is always in reach and brings the board and its moves together, with ${letterSpacing} letter spacing`, async ({ page }) => {
    await page.locator('main').evaluate((main, spacing) => { main.style.letterSpacing = spacing; }, letterSpacing);
    await expect(button(page, 'Best move')).toBeInViewport();
    await side(page, 'Think time', '1 s').check();
    await button(page, 'Best move').tap();
    await expect(status(page)).toContainText('Best move: ', SLOW);
    await expect(square(page, 'a1')).toBeInViewport({ ratio: 1 });
    await expect(square(page, 'h8')).toBeInViewport({ ratio: 1 });
    const bar = await button(page, 'Analyze again').boundingBox();
    await expect(lines(page)).toHaveCount(3);
    for (const line of await lines(page).all()) {
      const { y, height } = await line.getByRole('button').first().boundingBox();
      expect(y + height).toBeLessThan(bar.y);
    }
  });
}

test('plays a move by dragging with a finger, without scrolling the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only move a finger in Chromium');
  await loadFen(page, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  await side(page, 'Tap the board to', 'Play moves').check();
  await square(page, 'e2').scrollIntoViewIfNeeded();
  const middle = async (name) => {
    const { x, y, width, height } = await square(page, name).boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  };
  const [from, to] = [await middle('e2'), await middle('e4')];
  const scrolled = await page.evaluate(() => window.scrollY);
  const finger = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => finger.send('Input.dispatchTouchEvent', { type, touchPoints });

  await touch('touchStart', from);
  for (const part of [0.1, 0.4, 0.7, 1]) await touch('touchMove', { x: from.x, y: from.y + (to.y - from.y) * part });
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  await touch('touchEnd');
  await expect(fen(page)).toHaveText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
});

test('edits by touch', async ({ page }) => {
  const before = await fen(page).textContent();
  await square(page, 'e4').tap();
  await piece(page, 'White queen').tap();
  await expect(fen(page)).not.toHaveText(before);
  await button(page, 'Undo').tap();
  await expect(fen(page)).toHaveText(before);
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { analyzeFen, button, lines, loadFen, MATE_IN_ONE_FEN, openPicture, shotPath, shots, side, SLOW, status } from './screen.js';

const readPicture = async (page) => {
  await openPicture(page, shotPath(shots[0]));
  await expect(status(page)).toContainText('Board read', SLOW);
};
const analyze = async (page) => {
  await analyzeFen(page, MATE_IN_ONE_FEN);
  await expect(status(page)).toContainText('Best move: ', SLOW);
};

const SCREENS = {
  'the start screen': async () => {},
  'a board that was read': readPicture,
  'selecting the board': async (page) => {
    await readPicture(page);
    await button(page, 'Wrong area? Select the board').click();
  },
  'the best moves': analyze,
  'a suggested line': async (page) => {
    await analyze(page);
    await lines(page).nth(1).getByRole('button').first().click();
  },
  'playing moves': async (page) => {
    await loadFen(page, MATE_IN_ONE_FEN);
    await side(page, 'Tap the board to', 'Play moves').check();
  },
  'an impossible board': async (page) => {
    await loadFen(page, MATE_IN_ONE_FEN);
    await button(page, 'Clear board').click();
  },
};

async function expectNoProblems(checker) {
  const { violations } = await checker.analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(' | ')}`)).toEqual([]);
}

test.beforeEach(({ page }) => page.goto('./'));

for (const [screen, open] of Object.entries(SCREENS)) {
  test(`${screen} passes the accessibility check`, async ({ page }) => {
    await open(page);
    await expectNoProblems(new AxeBuilder({ page }));

    await page.emulateMedia({ colorScheme: 'dark' });
    await expectNoProblems(new AxeBuilder({ page }).withRules(['color-contrast']));
  });
}

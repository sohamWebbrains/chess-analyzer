import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const screenshot = fileURLToPath(new URL('../fixtures/mate-in-one.png', import.meta.url));

test('goes from a screenshot to the best move', async ({ page }) => {
  const status = page.locator('#msg');
  await page.goto('/');
  await page.getByLabel('Screenshot').setInputFiles(screenshot);
  await expect(status).toContainText('Board read', { timeout: 20_000 });
  await expect(page.locator('#fen')).toHaveText('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1');

  await page.getByLabel('To move').selectOption('w');
  await page.getByRole('button', { name: 'Best move' }).click();
  await expect(status).toContainText('Best move: Qxf7#', { timeout: 15_000 });

  await page.getByLabel('To move').selectOption('b');
  await page.getByRole('button', { name: 'Best move' }).click();
  await expect(status).toContainText('Best move: ', { timeout: 15_000 });
  await expect(status).not.toContainText('Qxf7#');
});

import { expect, test } from '@playwright/test';
import { status } from './screen.js';

test('opens and asks for a screenshot', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./');

  await expect(status(page)).toHaveText('Paste, drop or choose a screenshot.');
  await expect(page.getByLabel('Screenshot')).toBeVisible();
  expect(errors).toEqual([]);
});

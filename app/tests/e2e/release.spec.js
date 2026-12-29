import { expect, test } from '@playwright/test';
import { analyzeFen, fen, MATE_IN_ONE, MATE_IN_ONE_FEN, openPicture, SLOW, status } from './screen.js';

test('works under a security header that blocks every other site', async ({ page }) => {
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  const response = await page.goto('/');
  expect(response.headers()['content-security-policy']).toContain("default-src 'none'");
  await openPicture(page, MATE_IN_ONE);
  await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN, SLOW);
  await analyzeFen(page, MATE_IN_ONE_FEN);
  await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);
  expect(errors).toEqual([]);

  const blocked = await page.evaluate(() => new Promise((resolve) => {
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective }) => resolve(effectiveDirective), { once: true });
    fetch('https://example.com/').catch(() => {});
  }));
  expect(blocked).toBe('connect-src');
});

test('keeps engine and model for a year under an address that changes with their content', async ({ page, request }) => {
  const addresses = new Set();
  page.context().on('request', (sent) => addresses.add(sent.url()));
  await page.goto('/');
  await analyzeFen(page, MATE_IN_ONE_FEN);
  await expect(status(page)).toContainText('Best move', SLOW);

  const large = [...addresses].filter((address) => /\/(engine|model)\//.test(address));
  expect(large.map((address) => new URL(address).pathname.split('.').at(-1))).toEqual(expect.arrayContaining(['js', 'onnx']));
  for (const address of large) {
    expect(address).toMatch(/\?v=[0-9a-f]{10}(#|$)/);
    expect((await request.get(address)).headers()['cache-control']).toContain('immutable');
  }
  expect((await request.get('/')).headers()['cache-control']).toBe('no-cache');
});

test('shows the licences and credits', async ({ page }) => {
  await page.goto('/');
  const opening = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Licences and credits' }).click();
  const licences = await opening;
  await expect(licences.locator('body')).toContainText('https://github.com/nmrugg/stockfish.js/tree/v19.0.2');
  await expect(licences.locator('body')).toContainText('react-dom');
});

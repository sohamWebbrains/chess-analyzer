import { statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { analyzeFen, button, fen, loadFen, MATE_IN_ONE, MATE_IN_ONE_FEN, openPicture, SLOW, status } from './screen.js';
import { serveSite } from './site.js';

const sizeOf = (path) => statSync(new URL(`../../${path}`, import.meta.url)).size;
const MODEL_BYTES = sizeOf('public/model/squarenet.onnx');
const RUNTIME_BYTES = sizeOf('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm');
const MODEL_PERCENT = Math.floor((MODEL_BYTES / (MODEL_BYTES + RUNTIME_BYTES)) * 100);

const saved = (page) => page.getByText('This app works without internet.');
const updateReady = (page) => page.getByText('Update ready.');

test.describe('in a sub-folder of a site', () => {
  test.use({ serviceWorkers: 'allow' });

  let site;

  test.beforeEach(async ({ page }) => {
    site = await serveSite('/games/chess/');
    await page.goto(site.url);
    await expect(saved(page)).toBeVisible(SLOW);
  });

  test.afterEach(() => site.close());

  test('keeps working when the site is gone, before and after a restart', async ({ page }) => {
    await site.close();
    await analyzeFen(page, MATE_IN_ONE_FEN);
    await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);

    await page.reload();
    await openPicture(page, MATE_IN_ONE);
    await expect(status(page)).toContainText('Board read', SLOW);
    await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);
    await analyzeFen(page, MATE_IN_ONE_FEN);
    await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);
  });

  test('asks before it switches to a new version', async ({ page }) => {
    site.publishUpdate();
    await page.reload();
    await expect(updateReady(page)).toBeVisible(SLOW);
    await loadFen(page, MATE_IN_ONE_FEN);
    await button(page, 'Later').click();
    await expect(updateReady(page)).toBeHidden();
    await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN);

    await page.reload();
    await expect(updateReady(page)).toBeVisible(SLOW);
    await loadFen(page, MATE_IN_ONE_FEN);
    await button(page, 'Update now').click();
    await expect(fen(page)).toBeHidden(SLOW);
    await expect(status(page)).toHaveText('Paste, drop or choose a screenshot.');
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).waiting)).toBeNull();
    await expect(updateReady(page)).toBeHidden();
  });

  test('has what a phone needs to install it', async ({ page }) => {
    const { manifest, sizes } = await page.evaluate(async () => {
      const address = document.querySelector('link[rel="manifest"]').href;
      const content = await (await fetch(address)).json();
      const measure = async (path) => {
        const { width, height } = await createImageBitmap(await (await fetch(new URL(path, address))).blob());
        return `${width}x${height}`;
      };
      const pictures = content.icons.filter(({ type }) => type === 'image/png');
      const apple = document.querySelector('link[rel="apple-touch-icon"]').href;
      return { manifest: content, sizes: await Promise.all([...pictures.map(({ src }) => src), apple].map(measure)) };
    });
    expect(manifest).toMatchObject({ display: 'standalone', start_url: './', scope: './' });
    expect(manifest.icons.map(({ purpose }) => purpose)).toContain('maskable');
    expect(sizes).toEqual(['192x192', '512x512', '512x512', '180x180']);
  });
});

test.describe('at its own address', () => {
  test.use({ serviceWorkers: 'allow' });

  test('reads and analyses without a connection after the first visit', async ({ page, context }) => {
    await page.goto('./');
    await expect(saved(page)).toBeVisible(SLOW);
    await context.setOffline(true);
    await page.reload();
    await openPicture(page, MATE_IN_ONE);
    await expect(fen(page)).toHaveText(MATE_IN_ONE_FEN, SLOW);
    await analyzeFen(page, MATE_IN_ONE_FEN);
    await expect(status(page)).toContainText('Best move: Qxf7#', SLOW);
    await page.goto('licences.txt');
    await expect(page.locator('body')).toContainText('Stockfish');
  });
});

test.describe('on a slow connection', () => {
  test('shows how much of the board reader has loaded', async ({ page }) => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route('**/ort-wasm*.wasm', async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('./');
    const progress = page.getByRole('progressbar', { name: `Getting the board reader ready: ${MODEL_PERCENT}%.` });
    await expect(progress).toBeVisible(SLOW);
    release();
    await expect(page.getByRole('progressbar')).toBeHidden(SLOW);
  });
});

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const publicDir = new URL('../public/', import.meta.url);
const icons = [['icon-192.png', 192], ['icon-512.png', 512], ['maskable-512.png', 512], ['apple-touch-icon.png', 180]];

const svg = await readFile(new URL('icon.svg', publicDir), 'utf8');
const browser = await chromium.launch();
for (const [name, side] of icons) {
  const page = await browser.newPage({ viewport: { width: side, height: side } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
  await page.screenshot({ path: fileURLToPath(new URL(`icons/${name}`, publicDir)) });
  await page.close();
}
await browser.close();
console.log(`Made ${icons.length} icons`);

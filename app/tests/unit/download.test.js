import { afterEach, expect, test, vi } from 'vitest';
import { downloadAll } from '../../src/lib/download.js';

afterEach(() => vi.unstubAllGlobals());

const serve = (files) => vi.stubGlobal('fetch', async (url) => (files[url] ? new Response(new Uint8Array(files[url])) : new Response('', { status: 404 })));

test('returns every file and reports the share loaded', async () => {
  serve({ a: [1, 2, 3], b: [4] });
  const shares = [];
  const files = await downloadAll(['a', 'b'], 4, (share) => shares.push(share));
  expect(files).toEqual([new Uint8Array([1, 2, 3]), new Uint8Array([4])]);
  expect(shares).toEqual([...shares].sort());
  expect(shares.at(-1)).toBe(1);
});

test('never reports more than everything', async () => {
  serve({ a: [1, 2, 3] });
  const shares = [];
  await downloadAll(['a'], 2, (share) => shares.push(share));
  expect(shares.at(-1)).toBe(1);
});

test('reports each percent once, however small the pieces are', async () => {
  const pieces = 2000;
  const body = new ReadableStream({
    start(controller) {
      for (let piece = 0; piece < pieces; piece++) controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  vi.stubGlobal('fetch', async () => new Response(body));
  const shares = [];
  await downloadAll(['a'], pieces, (share) => shares.push(share));
  expect(shares).toEqual(Array.from({ length: 100 }, (_, index) => (index + 1) / 100));
});

test('fails when a file is missing', async () => {
  serve({ a: [1] });
  await expect(downloadAll(['a', 'gone'], 2, () => {})).rejects.toThrow('gone answered 404');
});

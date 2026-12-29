import { expect, test } from 'vitest';
import { headersFor, parseHeaders, readSiteHeaders } from '../../scripts/siteHeaders.mjs';

const rules = readSiteHeaders();
const headerOf = (path, name) => Object.fromEntries(headersFor(rules, path))[name];

test('reads rules for exact paths and for whole folders', () => {
  const parsed = parseHeaders('/*\n  X-One: a: b\n\n/sw.js\n  X-Two: c\n');
  expect(headersFor(parsed, '/sw.js')).toEqual([['X-One', 'a: b'], ['X-Two', 'c']]);
  expect(headersFor(parsed, '/sw.json')).toEqual([['X-One', 'a: b']]);
});

test.each(['/', '/index.html', '/sw.js', '/engine/any.js', '/model/any.onnx', '/assets/any.js', '/licences.txt'])('%s only runs files of the app', (path) => {
  const policy = headerOf(path, 'Content-Security-Policy');
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toMatch(/unsafe-inline|'unsafe-eval'|https?:|\*/);
});

test.each(['/engine/any.wasm', '/model/any.onnx', '/assets/any.wasm'])('%s is kept for a year', (path) => {
  expect(headerOf(path, 'Cache-Control')).toBe('public, max-age=31536000, immutable');
});

test.each(['/', '/index.html', '/sw.js'])('%s is checked for updates on every visit', (path) => {
  expect(headerOf(path, 'Cache-Control')).toBe('no-cache');
});

test('sends no header twice, because hosts join the values', () => {
  for (const { pattern } of rules) {
    const names = headersFor(rules, pattern.replace('*', 'any')).map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
  }
});

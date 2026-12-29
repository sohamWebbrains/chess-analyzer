import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { headersFor, readSiteHeaders } from '../../scripts/siteHeaders.mjs';

const DIST = new URL('../../dist/', import.meta.url);
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.txt': 'text/plain', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
};

export async function serveSite(folder) {
  const rules = readSiteHeaders();
  let release = 0;
  const server = createServer(async ({ url }, response) => {
    const { pathname } = new URL(url, 'http://localhost');
    const name = pathname.slice(folder.length) || 'index.html';
    const body = pathname.startsWith(folder) && await readFile(new URL(name, DIST)).catch(() => null);
    if (!body) {
      response.writeHead(404).end();
      return;
    }
    headersFor(rules, `/${name}`).forEach(([header, value]) => response.setHeader(header, value));
    response.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream' });
    response.end(name === 'sw.js' && release ? `${body}\n// ${release}` : body);
  });
  await new Promise((resolve) => server.listen(0, 'localhost', resolve));
  return {
    url: `http://localhost:${server.address().port}${folder}`,
    publishUpdate: () => { release++; },
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };
}
